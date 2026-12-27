package ai.amicabet.service

import ai.amicabet.domain.LockedBet
import ai.amicabet.repository.BetRepository
import ai.amicabet.repository.BetTransaction
import ai.amicabet.repository.FriendRepository
import ai.amicabet.repository.TokenReason
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO

/**
 * Only the two players of a bet can see it, answer it or vote on it. For anybody else the bet does
 * not exist, so they get NotFound.
 *
 * Each player's wager leaves their balance when they join the bet: the creator's on create, the
 * opponent's on accept. Every token move is recorded in token_transaction.
 */
final class BetServiceImpl(
    bets: BetRepository[IO],
    friends: FriendRepository[IO],
) extends BetService[IO]:

  /** HTTP POST /bets: the caller challenges a friend, and the caller's wager is taken now. */
  def createBet(
      callerId: BettorId,
      opponentId: BettorId,
      title: Title,
      wager: Wager,
      description: Option[Description],
  ): IO[CreateBetOutput] =
    for
      exists <- friends.bettorExists(opponentId)
      _      <- IO.raiseUnless(exists)(NotFound("No bettor with this id"))
      friend <- friends.areFriends(callerId, opponentId)
      _      <- IO.raiseUnless(friend)(NotFriends("You can only bet with a friend"))
      id     <- IO.randomUUID.map(BetId(_))
      _ <- bets.transact { tx =>
        for
          _     <- tx.insert(id, callerId, opponentId, title, description, wager)
          taken <- tx.move(callerId, id, -wager.value, TokenReason.Wager)
          _     <- IO.raiseUnless(taken)(notEnoughTokens)
        yield ()
      }
      bet <- findBet(id, callerId)
    yield CreateBetOutput(bet)

  /**
   * HTTP PUT /bets/{betId}/answer: only the opponent answers, and only while the bet is pending.
   * Accepting takes the opponent's wager. Rejecting gives the creator's wager back.
   */
  def answerBet(callerId: BettorId, betId: BetId, answer: Answer): IO[AnswerBetOutput] =
    val change = bets.transact { tx =>
      for
        bet <- lockBet(tx, betId, callerId)
        _   <- IO.raiseUnless(bet.opponentId == callerId)(betNotFound)
        _ <-
          IO.raiseUnless(bet.status == BetStatus.PENDING)(BetNotPending("The bet is not pending"))
        _ <- answer match
          case Answer.REJECT =>
            tx.move(bet.creatorId, betId, bet.wager.value, TokenReason.Refund) *>
              tx.setStatus(betId, BetStatus.REJECTED)
          case Answer.ACCEPT =>
            for
              taken <- tx.move(callerId, betId, -bet.wager.value, TokenReason.Wager)
              _     <- IO.raiseUnless(taken)(notEnoughTokens)
              _     <- tx.setStatus(betId, BetStatus.ACTIVE)
            yield ()
      yield ()
    }
    change *> findBet(betId, callerId).map(AnswerBetOutput(_))

  /**
   * HTTP PUT /bets/{betId}/cancel: only the creator cancels, and only while the bet is pending.
   * The creator gets the wager back.
   */
  def cancelBet(callerId: BettorId, betId: BetId): IO[CancelBetOutput] =
    val change = bets.transact { tx =>
      for
        bet <- lockBet(tx, betId, callerId)
        _   <- IO.raiseUnless(bet.creatorId == callerId)(betNotFound)
        _ <-
          IO.raiseUnless(bet.status == BetStatus.PENDING)(BetNotPending("The bet is not pending"))
        _ <- tx.move(callerId, betId, bet.wager.value, TokenReason.Refund)
        _ <- tx.setStatus(betId, BetStatus.CANCELLED)
      yield ()
    }
    change *> findBet(betId, callerId).map(CancelBetOutput(_))

  /**
   * HTTP POST /bets/{betId}/votes: each player names the winner once. The second vote settles the
   * bet (the winner gets both wagers) or makes it void (each player gets their wager back).
   */
  def vote(callerId: BettorId, betId: BetId, winnerId: BettorId): IO[VoteOutput] =
    val change = bets.transact { tx =>
      for
        bet <- lockBet(tx, betId, callerId)
        _ <- IO.raiseUnless(bet.players.contains(winnerId))(
          NotFound("The winner must be one of the two players")
        )
        _ <- IO.raiseUnless(bet.status == BetStatus.ACTIVE)(BetNotActive("The bet is not active"))
        added   <- tx.addVote(betId, callerId, winnerId)
        _       <- IO.raiseUnless(added)(AlreadyVoted("You already voted on this bet"))
        winners <- tx.chosenWinners(betId)
        _       <- settleIfBothVoted(tx, betId, bet, winners)
      yield ()
    }
    change *> findBet(betId, callerId).map(VoteOutput(_))

  /** HTTP GET /bets/{betId} */
  def getBet(callerId: BettorId, betId: BetId): IO[GetBetOutput] =
    findBet(betId, callerId).map(GetBetOutput(_))

  /** HTTP GET /bets?status= */
  def listMyBets(callerId: BettorId, status: Option[BetStatus]): IO[ListMyBetsOutput] =
    bets.list(callerId, status).map(ListMyBetsOutput(_))

  private def settleIfBothVoted(
      tx: BetTransaction[IO],
      betId: BetId,
      bet: LockedBet,
      winners: List[BettorId],
  ): IO[Unit] =
    winners match
      case List(first, second) if first == second =>
        tx.move(first, betId, 2 * bet.wager.value, TokenReason.Win) *>
          tx.resolve(betId, BetStatus.SETTLED)
      case List(_, _) =>
        tx.move(bet.creatorId, betId, bet.wager.value, TokenReason.Refund) *>
          tx.move(bet.opponentId, betId, bet.wager.value, TokenReason.Refund) *>
          tx.resolve(betId, BetStatus.VOID)
      case _ => IO.unit

  private val betNotFound = NotFound("No bet with this id")

  private val notEnoughTokens = InsufficientBalance("Not enough tokens to cover the wager")

  private def findBet(betId: BetId, callerId: BettorId): IO[Bet] =
    bets.find(betId, callerId).flatMap(IO.fromOption(_)(betNotFound))

  /** Locks the bet for the rest of the transaction. Fails with NotFound if the caller is not a player. */
  private def lockBet(tx: BetTransaction[IO], betId: BetId, callerId: BettorId): IO[LockedBet] =
    tx.lock(betId).flatMap {
      case Some(bet) if bet.players.contains(callerId) => IO.pure(bet)
      case _                                           => IO.raiseError(betNotFound)
    }
