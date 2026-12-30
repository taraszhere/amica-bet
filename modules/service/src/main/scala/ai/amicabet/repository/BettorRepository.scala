package ai.amicabet.repository

import java.util.UUID

import ai.amicabet.repository.Codecs.*
import ai.amicabet.util.Credentials
import amicabet.common.*
import amicabet.service.*
import cats.effect.Resource
import cats.effect.Sync
import cats.syntax.all.*
import skunk.*
import skunk.codec.all.*
import skunk.data.Completion
import skunk.implicits.*

trait BettorRepository[F[_]]:

  /** Adds a bettor with the default balance of 100. Returns false when the email is taken. */
  def create(id: UUID, email: String, displayName: String, passwordHash: String): F[Boolean]

  def findCredentials(email: String): F[Option[Credentials]]

  /** The tokens the bettor has now. Wagers of pending and active bets are already taken out. */
  def balance(id: BettorId): F[Int]

  /** Every change to the bettor's balance, newest first. */
  def transactions(id: BettorId): F[List[TokenTransaction]]

object BettorRepository:

  def make[F[_]: Sync](session: Resource[F, Session[F]]): BettorRepository[F] =
    new BettorRepository[F]:

      def create(id: UUID, email: String, displayName: String, passwordHash: String): F[Boolean] =
        session.use(_.execute(insert)((id, email, displayName, passwordHash))).map {
          case Completion.Insert(rows) => rows == 1
          case _                       => false
        }

      def findCredentials(email: String): F[Option[Credentials]] =
        session.use(_.option(selectCredentials)(email))

      def balance(id: BettorId): F[Int] =
        session.use(_.unique(selectBalance)(id))

      def transactions(id: BettorId): F[List[TokenTransaction]] =
        session.use(_.execute(selectTransactions)(id))

  // One statement adds the bettor and records their start tokens.
  // ON CONFLICT DO NOTHING inserts no bettor when the email is already taken, so no row at all.
  private val insert: Command[(UUID, String, String, String)] = sql"""
    WITH new_bettor AS (
      INSERT INTO bettor (id, email, display_name, password_hash)
      VALUES ($uuid, $text, $text, $text)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, balance
    )
    INSERT INTO token_transaction (bettor_id, amount, reason)
    SELECT id, balance, 'start'
    FROM new_bettor
  """.command

  private val selectCredentials: Query[String, Credentials] = sql"""
    SELECT id, password_hash
    FROM bettor
    WHERE email = $text
  """.query(uuid *: text).to[Credentials]

  private val selectBalance: Query[BettorId, Int] = sql"""
    SELECT balance
    FROM bettor
    WHERE id = $bettorId
  """.query(int4)

  private val transactionBet: Decoder[TransactionBet] =
    (betId ~ title ~ betStatus ~ bettor).map { case id ~ title ~ status ~ friend =>
      TransactionBet(id = id, title = title, status = status, friend = friend)
    }

  private val transaction: Decoder[TokenTransaction] =
    (int8 ~ int4 ~ tokenReason ~ int4 ~ dateTime ~ transactionBet.opt).map {
      case id ~ amount ~ reason ~ balanceAfter ~ createdAt ~ bet =>
        TokenTransaction(
          id = id,
          amount = amount,
          reason = reason,
          balanceAfter = balanceAfter,
          createdAt = createdAt,
          bet = bet,
        )
    }

  // LEFT JOIN because the start tokens have no bet, so their bet columns are NULL.
  // The friend is the player of the bet who is not this bettor.
  // balanceAfter adds up this bettor's amounts in the order they were written (id order),
  // so the newest row's balanceAfter is the balance now.
  private val selectTransactions: Query[BettorId, TokenTransaction] = sql"""
    SELECT t.id, t.amount, t.reason,
           CAST(SUM(t.amount) OVER (ORDER BY t.id) AS INTEGER),
           t.created_at,
           b.id, b.title, b.status, f.id, f.display_name
    FROM token_transaction t
    LEFT JOIN bet b      ON b.id = t.bet_id
    LEFT JOIN creator cr ON cr.bet_id = b.id
    LEFT JOIN opponent o ON o.bet_id = b.id
    LEFT JOIN bettor f   ON f.id = CASE WHEN cr.bettor_id = t.bettor_id THEN o.bettor_id
                                        ELSE cr.bettor_id END
    WHERE t.bettor_id = $bettorId
    ORDER BY t.id DESC
  """.query(transaction)
