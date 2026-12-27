package ai.amicabet.service

import ai.amicabet.repository.FriendRepository
import ai.amicabet.util.Emails
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO

final class FriendServiceImpl(friends: FriendRepository[IO]) extends FriendService[IO]:

  /** HTTP GET /bettors?email= */
  def searchBettor(callerId: BettorId, email: Email): IO[SearchBettorOutput] =
    friends.findBettor(Emails.normalize(email)).flatMap {
      case Some(bettor) => IO.pure(SearchBettorOutput(bettor))
      case None         => IO.raiseError(NotFound("No bettor with this email"))
    }

  /** HTTP POST /friend-requests. Sending a second request between the same two bettors does nothing. */
  def sendFriendRequest(callerId: BettorId, receiverId: BettorId): IO[Unit] =
    for
      exists <- friends.bettorExists(receiverId)
      _      <- IO.raiseUnless(exists && receiverId != callerId)(NotFound("No bettor with this id"))
      _      <- friends.sendFriendRequest(senderId = callerId, receiverId = receiverId)
    yield ()

  /** HTTP GET /friend-requests: my pending incoming requests. */
  def listFriendRequests(callerId: BettorId): IO[ListFriendRequestsOutput] =
    friends.selectPendingSenders(callerId).map(ListFriendRequestsOutput(_))

  /** HTTP PUT /friend-requests/{senderId}: only the receiver of a pending request can answer it. */
  def answerFriendRequest(callerId: BettorId, senderId: BettorId, answer: Answer): IO[Unit] =
    val status = answer match
      case Answer.ACCEPT => FriendshipStatus.ACCEPTED
      case Answer.REJECT => FriendshipStatus.REJECTED
    for
      answered <- friends.answerFriendRequest(senderId, receiverId = callerId, status)
      _        <- IO.raiseUnless(answered)(NotFound("No pending friend request from this bettor"))
    yield ()

  /** HTTP GET /friends: my accepted friends. */
  def listFriends(callerId: BettorId): IO[ListFriendsOutput] =
    friends.selectFriends(callerId).map(ListFriendsOutput(_))
