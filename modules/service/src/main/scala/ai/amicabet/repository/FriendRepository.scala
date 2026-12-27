package ai.amicabet.repository

import ai.amicabet.repository.Codecs.*
import amicabet.common.*
import cats.effect.Resource
import cats.effect.Sync
import cats.syntax.all.*
import skunk.*
import skunk.codec.all.*
import skunk.data.Completion
import skunk.implicits.*

trait FriendRepository[F[_]]:

  def findBettor(email: Email): F[Option[Bettor]]

  def bettorExists(id: BettorId): F[Boolean]

  /** True when the two bettors have an accepted request between them, whoever sent it. */
  def areFriends(a: BettorId, b: BettorId): F[Boolean]

  /** Adds a pending request. Does nothing when the two bettors already have a request between them. */
  def sendFriendRequest(senderId: BettorId, receiverId: BettorId): F[Unit]

  /** Sets the status of a pending request. Returns false when there is no such pending request. */
  def answerFriendRequest(
      senderId: BettorId,
      receiverId: BettorId,
      status: FriendshipStatus,
  ): F[Boolean]

  /** The bettors who sent a pending request to the receiver. */
  def selectPendingSenders(receiverId: BettorId): F[List[Bettor]]

  /** The bettors on the other side of an accepted request, whoever sent it. */
  def selectFriends(bettorId: BettorId): F[List[Bettor]]

object FriendRepository:

  def make[F[_]: Sync](session: Resource[F, Session[F]]): FriendRepository[F] =
    new FriendRepository[F]:

      def findBettor(email: Email): F[Option[Bettor]] =
        session.use(_.option(selectBettorByEmail)(email))

      def bettorExists(id: BettorId): F[Boolean] =
        session.use(_.unique(selectBettorExists)(id))

      def areFriends(a: BettorId, b: BettorId): F[Boolean] =
        session.use(_.unique(selectAreFriends)((a, b, b, a)))

      def sendFriendRequest(senderId: BettorId, receiverId: BettorId): F[Unit] =
        session.use(_.execute(insertFriendRequest)((senderId, receiverId))).void

      def answerFriendRequest(
          senderId: BettorId,
          receiverId: BettorId,
          status: FriendshipStatus,
      ): F[Boolean] =
        session.use(_.execute(updatePendingStatus)((status, senderId, receiverId))).map {
          case Completion.Update(rows) => rows == 1
          case _                       => false
        }

      def selectPendingSenders(receiverId: BettorId): F[List[Bettor]] =
        session.use(_.execute(selectSenders)(receiverId))

      def selectFriends(bettorId: BettorId): F[List[Bettor]] =
        session.use(_.execute(selectAccepted)((bettorId, bettorId)))

  private val selectBettorByEmail: Query[Email, Bettor] = sql"""
    SELECT id, display_name
    FROM bettor
    WHERE email = $email
  """.query(bettor)

  private val selectBettorExists: Query[BettorId, Boolean] = sql"""
    SELECT EXISTS (SELECT 1 FROM bettor WHERE id = $bettorId)
  """.query(bool)

  private val selectAreFriends: Query[(BettorId, BettorId, BettorId, BettorId), Boolean] = sql"""
    SELECT EXISTS (
      SELECT 1
      FROM friend_request
      WHERE ((sender_id = $bettorId AND receiver_id = $bettorId)
          OR (sender_id = $bettorId AND receiver_id = $bettorId))
        AND status = 'accepted'
    )
  """.query(bool)

  // The unique index on the pair (V8) makes a second request in either direction a conflict
  private val insertFriendRequest: Command[(BettorId, BettorId)] = sql"""
    INSERT INTO friend_request (sender_id, receiver_id, status)
    VALUES ($bettorId, $bettorId, 'pending')
    ON CONFLICT DO NOTHING
  """.command

  private val updatePendingStatus: Command[(FriendshipStatus, BettorId, BettorId)] = sql"""
    UPDATE friend_request
    SET status = $friendshipStatus
    WHERE sender_id = $bettorId AND receiver_id = $bettorId AND status = 'pending'
  """.command

  private val selectSenders: Query[BettorId, Bettor] = sql"""
    SELECT b.id, b.display_name
    FROM friend_request f, bettor b
    WHERE f.receiver_id = $bettorId
      AND f.status = 'pending'
      AND b.id = f.sender_id
    ORDER BY b.display_name
  """.query(bettor)

  private val selectAccepted: Query[(BettorId, BettorId), Bettor] = sql"""
    SELECT b.id, b.display_name
    FROM friend_request f, bettor b
    WHERE ((f.sender_id = $bettorId AND b.id = f.receiver_id)
        OR (f.receiver_id = $bettorId AND b.id = f.sender_id))
      AND f.status = 'accepted'
    ORDER BY b.display_name
  """.query(bettor)
