package ai.amicabet.repository

import ai.amicabet.repository.Codecs.*
import amicabet.common.*
import amicabet.service.*
import cats.effect.Resource
import cats.effect.Sync
import cats.syntax.all.*
import skunk.*
import skunk.codec.all.*
import skunk.data.Completion
import skunk.implicits.*

/** The status, wager and players of a bet, read with a lock on the bet row. */
final case class LockedBet(
    status: BetStatus,
    wager: Wager,
    creatorId: BettorId,
    opponentId: BettorId,
):
  def players: List[BettorId] = List(creatorId, opponentId)

/** Why a bettor's balance changed. Stored in token_transaction.reason. */
enum TokenReason(val value: String):
  case Start  extends TokenReason("start")
  case Wager  extends TokenReason("wager")
  case Win    extends TokenReason("win")
  case Refund extends TokenReason("refund")

trait BetRepository[F[_]]:

  /** The bet, if the bettor is one of its two players. `myVote` is the vote of that bettor. */
  def find(id: BetId, bettorId: BettorId): F[Option[Bet]]

  /** The bets of the bettor, newest first, with only the given status if there is one. */
  def list(bettorId: BettorId, status: Option[BetStatus]): F[List[Bet]]

  /**
   * Runs `f` in one database transaction. An error raised in `f` rolls back everything it wrote, so
   * a bet's status and the balances always change together.
   */
  def transact[A](f: BetTransaction[F] => F[A]): F[A]

/** The steps that change a bet and move tokens. They run only inside `BetRepository.transact`. */
trait BetTransaction[F[_]]:

  /** Adds a pending bet with its creator and opponent. */
  def insert(
      id: BetId,
      creatorId: BettorId,
      opponentId: BettorId,
      title: Title,
      description: Option[Description],
      wager: Wager,
  ): F[Unit]

  /** Reads the bet and locks its row until the transaction ends, so two answers or votes wait. */
  def lock(id: BetId): F[Option[LockedBet]]

  def setStatus(id: BetId, status: BetStatus): F[Unit]

  /** Sets a final status, settled or void, with the time it happened. */
  def resolve(id: BetId, status: BetStatus): F[Unit]

  /**
   * Adds `amount` to the bettor's balance (a negative amount takes tokens) and records it in
   * token_transaction. Returns false, and changes nothing, when the balance would go below 0.
   */
  def move(bettorId: BettorId, betId: BetId, amount: Int, reason: TokenReason): F[Boolean]

  /** Adds the bettor's vote. Returns false when the bettor already voted on this bet. */
  def addVote(id: BetId, voterId: BettorId, winnerId: BettorId): F[Boolean]

  /** The winner named in each vote on the bet. */
  def chosenWinners(id: BetId): F[List[BettorId]]

object BetRepository:

  def make[F[_]: Sync](session: Resource[F, Session[F]]): BetRepository[F] =
    new BetRepository[F]:

      def find(id: BetId, bettorId: BettorId): F[Option[Bet]] =
        session.use(_.option(selectOne)((bettorId, id, bettorId, bettorId)))

      def list(bettorId: BettorId, status: Option[BetStatus]): F[List[Bet]] =
        session.use(_.execute(selectAll)((bettorId, bettorId, bettorId, status, status)))

      def transact[A](f: BetTransaction[F] => F[A]): F[A] =
        session.use(s => s.transaction.use(_ => f(transactionOn(s))))

  private def transactionOn[F[_]: Sync](s: Session[F]): BetTransaction[F] =
    new BetTransaction[F]:

      def insert(
          id: BetId,
          creatorId: BettorId,
          opponentId: BettorId,
          title: Title,
          description: Option[Description],
          wager: Wager,
      ): F[Unit] =
        s.execute(insertBet)((id, title, description, wager)) *>
          s.execute(insertCreator)((creatorId, id)) *>
          s.execute(insertOpponent)((opponentId, id)).void

      def lock(id: BetId): F[Option[LockedBet]] =
        s.option(selectForUpdate)(id)

      def setStatus(id: BetId, status: BetStatus): F[Unit] =
        s.execute(updateStatus)((status, id)).void

      def resolve(id: BetId, status: BetStatus): F[Unit] =
        s.execute(updateResolved)((status, id)).void

      def move(bettorId: BettorId, betId: BetId, amount: Int, reason: TokenReason): F[Boolean] =
        s.execute(updateBalance)((amount, bettorId, amount)).flatMap {
          case Completion.Update(1) =>
            s.execute(insertTokenTransaction)((bettorId, betId, amount, reason)).as(true)
          case _ => Sync[F].pure(false)
        }

      def addVote(id: BetId, voterId: BettorId, winnerId: BettorId): F[Boolean] =
        s.execute(insertVote)((voterId, id, winnerId)).map {
          case Completion.Insert(rows) => rows == 1
          case _                       => false
        }

      def chosenWinners(id: BetId): F[List[BettorId]] =
        s.execute(selectChosenWinners)(id)

  private val bet: Decoder[Bet] =
    (betId ~ title ~ description.opt ~ wager ~ betStatus ~ bettor ~ bettor ~
      bettorId.opt ~ bettorId.opt ~ dateTime ~ dateTime.opt).map {
      case id ~ title ~ description ~ wager ~ status ~ creator ~ opponent ~ myVote ~ winnerId ~
          createdAt ~ resolvedAt =>
        Bet(
          id = id,
          title = title,
          description = description,
          wager = wager,
          status = status,
          creator = creator,
          opponent = opponent,
          myVote = myVote,
          winnerId = winnerId,
          createdAt = createdAt,
          resolvedAt = resolvedAt,
        )
    }

  /**
   * Every bet with its two players, seen by one bettor. The winner is the bettor both votes named,
   * so it is read from either vote once the bet is settled.
   */
  private val betsSeenBy: Fragment[BettorId] = sql"""
    SELECT b.id, b.title, b.description, b.wager, b.status,
           c.id, c.display_name,
           o.id, o.display_name,
           (SELECT v.chosen_winner_id FROM vote v WHERE v.bet_id = b.id AND v.bettor_id = $bettorId),
           CASE WHEN b.status = 'settled'
             THEN (SELECT v.chosen_winner_id FROM vote v WHERE v.bet_id = b.id LIMIT 1)
           END,
           b.created_at, b.resolved_at
    FROM bet b, creator cr, opponent op, bettor c, bettor o
    WHERE cr.bet_id = b.id
      AND op.bet_id = b.id
      AND c.id = cr.bettor_id
      AND o.id = op.bettor_id
  """

  private val selectOne: Query[(BettorId, BetId, BettorId, BettorId), Bet] = sql"""
    $betsSeenBy
      AND b.id = $betId
      AND (cr.bettor_id = $bettorId OR op.bettor_id = $bettorId)
  """.query(bet)

  private val selectAll
      : Query[(BettorId, BettorId, BettorId, Option[BetStatus], Option[BetStatus]), Bet] = sql"""
    $betsSeenBy
      AND (cr.bettor_id = $bettorId OR op.bettor_id = $bettorId)
      AND (${betStatus.opt} IS NULL OR b.status = ${betStatus.opt})
    ORDER BY b.created_at DESC, b.id
  """.query(bet)

  private val insertBet: Command[(BetId, Title, Option[Description], Wager)] = sql"""
    INSERT INTO bet (id, title, description, wager, status)
    VALUES ($betId, $title, ${description.opt}, $wager, 'pending')
  """.command

  private val insertCreator: Command[(BettorId, BetId)] = sql"""
    INSERT INTO creator (bettor_id, bet_id)
    VALUES ($bettorId, $betId)
  """.command

  private val insertOpponent: Command[(BettorId, BetId)] = sql"""
    INSERT INTO opponent (bettor_id, bet_id)
    VALUES ($bettorId, $betId)
  """.command

  private val selectForUpdate: Query[BetId, LockedBet] = sql"""
    SELECT b.status, b.wager, cr.bettor_id, op.bettor_id
    FROM bet b, creator cr, opponent op
    WHERE b.id = $betId
      AND cr.bet_id = b.id
      AND op.bet_id = b.id
    FOR UPDATE OF b
  """.query(betStatus ~ wager ~ bettorId ~ bettorId).map {
    case status ~ wager ~ creatorId ~ opponentId =>
      LockedBet(status, wager, creatorId, opponentId)
  }

  private val updateStatus: Command[(BetStatus, BetId)] = sql"""
    UPDATE bet
    SET status = $betStatus
    WHERE id = $betId
  """.command

  private val updateResolved: Command[(BetStatus, BetId)] = sql"""
    UPDATE bet
    SET status = $betStatus, resolved_at = now()
    WHERE id = $betId
  """.command

  // The WHERE changes no row when the balance would go below 0.
  // The UPDATE locks the bettor row, so two moves on one bettor wait for each other.
  private val updateBalance: Command[(Int, BettorId, Int)] = sql"""
    UPDATE bettor
    SET balance = balance + $int4
    WHERE id = $bettorId
      AND balance + $int4 >= 0
  """.command

  private val tokenReason: Encoder[TokenReason] = text.contramap(_.value)

  private val insertTokenTransaction: Command[(BettorId, BetId, Int, TokenReason)] = sql"""
    INSERT INTO token_transaction (bettor_id, bet_id, amount, reason)
    VALUES ($bettorId, $betId, $int4, $tokenReason)
  """.command

  private val insertVote: Command[(BettorId, BetId, BettorId)] = sql"""
    INSERT INTO vote (bettor_id, bet_id, chosen_winner_id)
    VALUES ($bettorId, $betId, $bettorId)
    ON CONFLICT DO NOTHING
  """.command

  private val selectChosenWinners: Query[BetId, BettorId] = sql"""
    SELECT chosen_winner_id
    FROM vote
    WHERE bet_id = $betId
  """.query(bettorId)
