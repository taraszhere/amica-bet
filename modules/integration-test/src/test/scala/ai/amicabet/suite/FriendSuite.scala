package ai.amicabet.suite

import java.util.UUID

import ai.amicabet.SharedResources
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO
import cats.effect.Resource
import skunk.codec.all.*
import skunk.implicits.*
import weaver.GlobalRead
import weaver.IOSuite

/**
 * Calls the amicabet-service container over HTTP, with its real database. No KrakenD, so each
 * call passes the caller id itself, as KrakenD does with the X-Bettor-Id header.
 */
class FriendSuite(global: GlobalRead) extends IOSuite:

  override type Res = SharedResources

  def sharedResource: Resource[IO, SharedResources] =
    global.getOrFailR[SharedResources]()

  test("search finds a bettor by email, whatever the case of the email") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana    <- register(auth, "Ana")
        caller <- register(auth, "Ben")
        found  <- friends.searchBettor(caller.id, Email(ana.email.value.toUpperCase))
      yield expect(found.bettor == ana.bettor)
  }

  test("search for an unknown email fails with NotFound") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        caller <- register(auth, "Ben")
        search <- friends.searchBettor(caller.id, newEmail).attempt
      yield matches(search) { case Left(_: NotFound) => success }
  }

  test("a sent request shows only in the receiver's list, and is stored as sent by the caller") {
    case SharedResources(auth, friends, session, _, _) =>
      val select = sql"""
        SELECT status
        FROM friend_request
        WHERE sender_id = $uuid AND receiver_id = $uuid
      """.query(text)

      for
        ana            <- register(auth, "Ana")
        ben            <- register(auth, "Ben")
        _              <- friends.sendFriendRequest(ana.id, ben.id)
        bensRequests   <- friends.listFriendRequests(ben.id)
        anasRequests   <- friends.listFriendRequests(ana.id)
        anasFriends    <- friends.listFriends(ana.id)
        storedStatuses <- session.use(_.execute(select)((ana.id.value, ben.id.value)))
      yield expect.all(
        bensRequests.senders == List(ana.bettor),
        anasRequests.senders.isEmpty,
        anasFriends.friends.isEmpty,
        storedStatuses == List("pending"),
      )
  }

  test("sending a request to an unknown bettor fails with NotFound") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana  <- register(auth, "Ana")
        send <- friends.sendFriendRequest(ana.id, BettorId(UUID.randomUUID())).attempt
      yield matches(send) { case Left(_: NotFound) => success }
  }

  test("sending a request to yourself fails with NotFound") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana  <- register(auth, "Ana")
        send <- friends.sendFriendRequest(ana.id, ana.id).attempt
      yield matches(send) { case Left(_: NotFound) => success }
  }

  test("after an accept, both bettors see each other as friends") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana          <- register(auth, "Ana")
        ben          <- register(auth, "Ben")
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        _            <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT)
        anasFriends  <- friends.listFriends(ana.id)
        bensFriends  <- friends.listFriends(ben.id)
        bensRequests <- friends.listFriendRequests(ben.id)
      yield expect.all(
        anasFriends.friends == List(ben.bettor),
        bensFriends.friends == List(ana.bettor),
        bensRequests.senders.isEmpty,
      )
  }

  test("friends are listed by display name") { case SharedResources(auth, friends, _, _, _) =>
    for
      ana  <- register(auth, "Ana")
      cleo <- register(auth, "Cleo")
      ben  <- register(auth, "Ben")
      _    <- friends.sendFriendRequest(cleo.id, ana.id)
      _    <- friends.sendFriendRequest(ana.id, ben.id)
      _    <- friends.answerFriendRequest(ana.id, cleo.id, Answer.ACCEPT)
      _    <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT)
      list <- friends.listFriends(ana.id)
    yield expect(list.friends == List(ben.bettor, cleo.bettor))
  }

  test("after a reject, nobody is friends and a new request stays rejected") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana          <- register(auth, "Ana")
        ben          <- register(auth, "Ben")
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        _            <- friends.answerFriendRequest(ben.id, ana.id, Answer.REJECT)
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        anasFriends  <- friends.listFriends(ana.id)
        bensFriends  <- friends.listFriends(ben.id)
        bensRequests <- friends.listFriendRequests(ben.id)
      yield expect.all(
        anasFriends.friends.isEmpty,
        bensFriends.friends.isEmpty,
        bensRequests.senders.isEmpty,
      )
  }

  test("answering when there is no request fails with NotFound and makes no friends") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana         <- register(auth, "Ana")
        ben         <- register(auth, "Ben")
        answer      <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT).attempt
        bensFriends <- friends.listFriends(ben.id)
      yield expect(bensFriends.friends.isEmpty) and
        matches(answer) { case Left(_: NotFound) => success }
  }

  test("the sender cannot accept their own request") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana         <- register(auth, "Ana")
        ben         <- register(auth, "Ben")
        _           <- friends.sendFriendRequest(ana.id, ben.id)
        answer      <- friends.answerFriendRequest(ana.id, ben.id, Answer.ACCEPT).attempt
        anasFriends <- friends.listFriends(ana.id)
      yield expect(anasFriends.friends.isEmpty) and
        matches(answer) { case Left(_: NotFound) => success }
  }

  test("a request that was answered cannot be answered again") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana         <- register(auth, "Ana")
        ben         <- register(auth, "Ben")
        _           <- friends.sendFriendRequest(ana.id, ben.id)
        _           <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT)
        again       <- friends.answerFriendRequest(ben.id, ana.id, Answer.REJECT).attempt
        anasFriends <- friends.listFriends(ana.id)
      yield expect(anasFriends.friends == List(ben.bettor)) and
        matches(again) { case Left(_: NotFound) => success }
  }

  test("sending again after an accept keeps the friendship") {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana          <- register(auth, "Ana")
        ben          <- register(auth, "Ben")
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        _            <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT)
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        _            <- friends.sendFriendRequest(ben.id, ana.id)
        anasFriends  <- friends.listFriends(ana.id)
        anasRequests <- friends.listFriendRequests(ana.id)
        bensRequests <- friends.listFriendRequests(ben.id)
      yield expect.all(
        anasFriends.friends == List(ben.bettor),
        anasRequests.senders.isEmpty,
        bensRequests.senders.isEmpty,
      )
  }

  test(
    "a request back to a pending sender adds nothing, and the first request can still be accepted"
  ) {
    case SharedResources(auth, friends, _, _, _) =>
      for
        ana          <- register(auth, "Ana")
        ben          <- register(auth, "Ben")
        _            <- friends.sendFriendRequest(ana.id, ben.id)
        _            <- friends.sendFriendRequest(ben.id, ana.id)
        anasRequests <- friends.listFriendRequests(ana.id)
        _            <- friends.answerFriendRequest(ben.id, ana.id, Answer.ACCEPT)
        bensFriends  <- friends.listFriends(ben.id)
      yield expect.all(
        anasRequests.senders.isEmpty,
        bensFriends.friends == List(ana.bettor),
      )
  }

  /** A registered bettor with the email it registered with. */
  private case class Registered(bettor: Bettor, email: Email):
    def id: BettorId = bettor.id

  private val password = Password("correct horse battery")

  /** A new email for each bettor, so tests do not share bettors. */
  private def newEmail: Email = Email(s"${UUID.randomUUID()}@example.com")

  private def register(auth: AuthService[IO], name: String): IO[Registered] =
    val email = newEmail
    auth.register(email, DisplayName(name), password).map(output =>
      Registered(output.bettor, email)
    )
