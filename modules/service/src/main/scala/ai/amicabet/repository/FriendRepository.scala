package ai.amicabet.repository

import amicabet.common.*
import amicabet.common.FriendshipStatus.ACCEPTED
import amicabet.common.FriendshipStatus.PENDING
import cats.effect.Resource
import cats.effect.Sync
import cats.syntax.all.*
import org.typelevel.log4cats.Logger
import skunk.*
import skunk.codec.all.*
import skunk.data.Completion
import skunk.implicits.*

trait FriendRepository[F[_]]:
  def findBettor(email: Email): F[Either[NotFound, Bettor]]

  def upsertFriendRequest(
      requestorId: BettorId,
      receiverId: BettorId,
      status: FriendshipStatus,
  ): F[Unit]

  def selectPendingFriendships(callerId: BettorId): F[List[Bettor]]

  def selectFriends(callerId: BettorId): F[List[Bettor]]

object FriendRepository:

  private given bettorId: Codec[BettorId]       = uuid.imap(BettorId(_))(_.value)
  private given email: Codec[Email]             = text.imap(Email(_))(_.value)
  private given displayName: Codec[DisplayName] = text.imap(DisplayName(_))(_.value)

  private given status: Codec[FriendshipStatus] =
    text.eimap(e => FriendshipStatus.fromString(e).toRight(s"$e is not a valid friendship status"))(
      _.stringValue
    )

  private given bettor: Decoder[Bettor] =
    (bettorId ~ displayName).map { case id ~ name => Bettor(id, name) }

  def make[F[_]: {Sync, Logger}](session: Resource[F, Session[F]]): FriendRepository[F] =
    new FriendRepository[F]:
      override def findBettor(email: Email): F[Either[NotFound, Bettor]] =
        session.use(_.option(selectBettorByEmail)(email))
          .map(_.toRight(NotFound(s"Not found email $email")))

      override def upsertFriendRequest(
          requestorId: BettorId,
          receiverId: BettorId,
          status: FriendshipStatus,
      ): F[Unit] =
        for
          response <- session.use(_.execute(upsertFriendshipSql)(requestorId, receiverId, status))
          _ <- response match
            case Completion.Insert(_) =>
              Logger[F].info(s"Inserted friendship between $requestorId & $receiverId")
            case completion => Logger[F].error(
                s"An unexpected completion case $completion for:\n${upsertFriendshipSql.sql}"
              )
        yield ()

      override def selectPendingFriendships(callerId: BettorId): F[List[Bettor]] =
        session.use(_.execute(receivedFriendRequestByStatusSql)(callerId, PENDING))

      override def selectFriends(callerId: BettorId): F[List[Bettor]] =
        session.use(_.execute(receivedFriendRequestByStatusSql)(callerId, ACCEPTED))

  private val selectBettorByEmail: Query[Email, Bettor] = sql"""
    SELECT id, display_name
    FROM bettor
    WHERE email = $email
  """.query(bettor)

  private val upsertFriendshipSql: Command[(BettorId, BettorId, FriendshipStatus)] = sql"""
    INSERT INTO friend_request (sender_id, receiver_id, status)
    VALUES ($bettorId, $bettorId, $status)
    ON CONFLICT (sender_id, receiver_id)
    DO UPDATE SET
      status = EXCLUDED.status
    WHERE friend_request.status != 'rejected'
  """.command

  private val receivedFriendRequestByStatusSql: Query[(BettorId, FriendshipStatus), Bettor] = sql"""
    SELECT sender_id, display_name
    FROM friend_request as f
    WHERE receiver_id = $bettorId AND status = $status
  """.query(bettor)
