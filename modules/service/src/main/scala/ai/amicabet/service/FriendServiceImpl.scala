package ai.amicabet.service

import ai.amicabet.repository.FriendRepository
import amicabet.common.Answer
import amicabet.common.BettorId
import amicabet.common.Email
import amicabet.common.FriendshipStatus
import amicabet.common.FriendshipStatus.PENDING
import amicabet.service.FriendService
import amicabet.service.ListFriendRequestsOutput
import amicabet.service.ListFriendsOutput
import amicabet.service.SearchBettorOutput
import cats.effect.IO

class FriendServiceImpl(friendRepository: FriendRepository[IO])
    extends FriendService[IO]:

  /**
   * Finds a bettor by exact email. Returns id and display name only.
   *
   * HTTP GET /bettors
   */
  override def searchBettor(callerId: BettorId, email: Email): IO[SearchBettorOutput] =
    friendRepository.findBettor(email)
      .flatMap(IO.fromEither)
      .map(SearchBettorOutput(_))

  /** HTTP POST /friend-requests */
  override def sendFriendRequest(callerId: BettorId, receiverId: BettorId): IO[Unit] =
    friendRepository.upsertFriendRequest(
      receiverId = callerId,
      requestorId = receiverId,
      status = PENDING,
    )

  /**
   * My pending incoming requests.
   *
   * HTTP GET /friend-requests
   */
  override def listFriendRequests(callerId: BettorId): IO[ListFriendRequestsOutput] =
    friendRepository.selectPendingFriendships(callerId).map(ListFriendRequestsOutput(_))

  /**
   * HTTP PUT /friend-requests/{senderId}
   *
   * @param answer
   * What the other side says to a friend request or a bet.
   */
  override def answerFriendRequest(
      callerId: BettorId,
      senderId: BettorId,
      answer: Answer,
  ): IO[Unit] =
    val friendshipStatus = answer match
      case Answer.ACCEPT => FriendshipStatus.ACCEPTED
      case Answer.REJECT => FriendshipStatus.REJECTED
    friendRepository.upsertFriendRequest(
      requestorId = senderId,
      receiverId = callerId,
      status = friendshipStatus,
    )

  /**
   * My accepted friends.
   *
   * HTTP GET /friends
   */
  override def listFriends(callerId: BettorId): IO[ListFriendsOutput] =
    friendRepository.selectFriends(callerId).map(ListFriendsOutput(_))
