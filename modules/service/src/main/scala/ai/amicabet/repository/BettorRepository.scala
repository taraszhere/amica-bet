package ai.amicabet.repository

import java.util.UUID

import cats.effect.IO
import cats.effect.Resource
import skunk.*
import skunk.codec.all.*
import skunk.data.Completion
import skunk.implicits.*

/** What login needs to check a password. */
final case class Credentials(bettorId: UUID, passwordHash: String)

trait BettorRepository[F[_]]:

  /** Adds a bettor with the default balance of 100. Returns false when the email is taken. */
  def create(id: UUID, email: String, displayName: String, passwordHash: String): F[Boolean]

  def findCredentials(email: String): F[Option[Credentials]]

object BettorRepository:

  def skunk(session: Resource[IO, Session[IO]]): BettorRepository[IO] =
    new BettorRepository[IO]:

      def create(id: UUID, email: String, displayName: String, passwordHash: String): IO[Boolean] =
        session.use(_.execute(insert)((id, email, displayName, passwordHash))).map {
          case Completion.Insert(rows) => rows == 1
          case _                       => false
        }

      def findCredentials(email: String): IO[Option[Credentials]] =
        session.use(_.option(selectCredentials)(email))

  // ON CONFLICT DO NOTHING inserts no row when the email is already taken
  private val insert: Command[(UUID, String, String, String)] = sql"""
    INSERT INTO bettor (id, email, display_name, password_hash)
    VALUES ($uuid, $text, $text, $text)
    ON CONFLICT (email) DO NOTHING
  """.command

  private val selectCredentials: Query[String, Credentials] = sql"""
    SELECT id, password_hash
    FROM bettor
    WHERE email = $text
  """.query(uuid *: text).to[Credentials]
