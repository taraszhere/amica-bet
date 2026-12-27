package ai.amicabet.repository

import java.util.UUID

import ai.amicabet.repository.Codecs.bettorId
import ai.amicabet.util.Credentials
import amicabet.common.BettorId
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
