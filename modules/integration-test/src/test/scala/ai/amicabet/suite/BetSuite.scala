package ai.amicabet.suite

import java.util.UUID

import ai.amicabet.Players.*
import ai.amicabet.SharedResources
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO
import cats.effect.Resource
import cats.syntax.all.*
import weaver.GlobalRead
import weaver.IOSuite

/**
 * Calls the amicabet-service container over HTTP, with its real database. Each call passes the
 * caller id itself, as KrakenD does with the X-Bettor-Id header.
 */
class BetSuite(global: GlobalRead) extends IOSuite:

  override type Res = SharedResources

  def sharedResource: Resource[IO, SharedResources] =
    global.getOrFailR[SharedResources]()

  private def balances(stats: StatsService[IO], bettors: Bettor*): IO[List[Int]] =
    bettors.toList.traverse(bettor => stats.getMyBalance(bettor.id).map(_.balance))

  // Create

  test("a new bet with a friend is pending, both players see it, and no tokens are held") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        created <- bets.createBet(
          ana.id,
          ben.id,
          Title("Rain on Saturday"),
          Wager(30),
          Some(Description("Chicago, O'Hare weather station")),
        )
        bet = created.bet
        asBen <- bets.getBet(ben.id, bet.id)
        money <- balances(stats, ana, ben)
      yield expect.all(
        bet.status == BetStatus.PENDING,
        bet.creator == ana,
        bet.opponent == ben,
        bet.title == Title("Rain on Saturday"),
        bet.description.contains(Description("Chicago, O'Hare weather station")),
        bet.wager == Wager(30),
        bet.myVote.isEmpty,
        bet.winnerId.isEmpty,
        bet.resolvedAt.isEmpty,
        asBen.bet == bet,
        money == List(100, 100),
      )
  }

  test("a bet with a bettor who is not a friend fails with NotFriends") {
    case SharedResources(auth, _, _, bets, _) =>
      for
        ana    <- register(auth, "Ana")
        ben    <- register(auth, "Ben")
        create <- createBet(bets, ana, ben, 10).attempt
        list   <- bets.listMyBets(ben.id)
      yield expect(list.bets.isEmpty) and matches(create) { case Left(_: NotFriends) => success }
  }

  test("a bet with a pending friend request fails with NotFriends") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        ana    <- register(auth, "Ana")
        ben    <- register(auth, "Ben")
        _      <- friends.sendFriendRequest(ana.id, ben.id)
        create <- createBet(bets, ana, ben, 10).attempt
      yield matches(create) { case Left(_: NotFriends) => success }
  }

  test("a bet with yourself fails with NotFriends") { case SharedResources(auth, _, _, bets, _) =>
    for
      ana    <- register(auth, "Ana")
      create <- createBet(bets, ana, ana, 10).attempt
    yield matches(create) { case Left(_: NotFriends) => success }
  }

  test("a bet with an unknown bettor fails with NotFound") {
    case SharedResources(auth, _, _, bets, _) =>
      for
        ana <- register(auth, "Ana")
        unknown = Bettor(BettorId(UUID.randomUUID()), DisplayName("Nobody"))
        create <- createBet(bets, ana, unknown, 10).attempt
      yield matches(create) { case Left(_: NotFound) => success }
  }

  test("a wager above the creator's balance fails with InsufficientBalance") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        create     <- createBet(bets, ana, ben, 101).attempt
        list       <- bets.listMyBets(ana.id)
      yield expect(list.bets.isEmpty) and
        matches(create) { case Left(_: InsufficientBalance) => success }
  }

  // Answer

  test("accepting holds the wager from both players") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- createBet(bets, ana, ben, 30)
        accepted   <- bets.answerBet(ben.id, bet.id, Answer.ACCEPT)
        money      <- balances(stats, ana, ben)
      yield expect.all(accepted.bet.status == BetStatus.ACTIVE, money == List(70, 70))
  }

  test("rejecting ends the bet and moves no tokens") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- createBet(bets, ana, ben, 30)
        rejected   <- bets.answerBet(ben.id, bet.id, Answer.REJECT)
        money      <- balances(stats, ana, ben)
      yield expect.all(rejected.bet.status == BetStatus.REJECTED, money == List(100, 100))
  }

  test("the creator cannot answer their own bet") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- createBet(bets, ana, ben, 30)
        answer     <- bets.answerBet(ana.id, bet.id, Answer.ACCEPT).attempt
        after      <- bets.getBet(ana.id, bet.id)
        money      <- balances(stats, ana, ben)
      yield expect.all(after.bet.status == BetStatus.PENDING, money == List(100, 100)) and
        matches(answer) { case Left(_: NotFound) => success }
  }

  test("a bettor who is not a player cannot answer, see or list the bet") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        bet              <- createBet(bets, ana, ben, 30)
        answer           <- bets.answerBet(cleo.id, bet.id, Answer.ACCEPT).attempt
        get              <- bets.getBet(cleo.id, bet.id).attempt
        list             <- bets.listMyBets(cleo.id)
      yield expect(list.bets.isEmpty) and
        matches(answer) { case Left(_: NotFound) => success } and
        matches(get) { case Left(_: NotFound) => success }
  }

  test("a bet that was answered cannot be answered again") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- activeBet(bets, ana, ben, 30)
        again      <- bets.answerBet(ben.id, bet.id, Answer.ACCEPT).attempt
        reject     <- bets.answerBet(ben.id, bet.id, Answer.REJECT).attempt
        money      <- balances(stats, ana, ben)
      yield expect(money == List(70, 70)) and
        matches(again) { case Left(_: BetNotPending) => success } and
        matches(reject) { case Left(_: BetNotPending) => success }
  }

  test("accepting fails with InsufficientBalance when the creator spent the tokens meanwhile") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        toBen            <- createBet(bets, ana, ben, 60)
        _                <- activeBet(bets, ana, cleo, 60)
        accept           <- bets.answerBet(ben.id, toBen.id, Answer.ACCEPT).attempt
        after            <- bets.getBet(ben.id, toBen.id)
        money            <- balances(stats, ana, ben)
      yield expect.all(after.bet.status == BetStatus.PENDING, money == List(40, 100)) and
        matches(accept) { case Left(_: InsufficientBalance) => success }
  }

  test("two friends accepting at the same time cannot take more than the creator has") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        toBen            <- createBet(bets, ana, ben, 60)
        toCleo           <- createBet(bets, ana, cleo, 60)
        answers <- (
          bets.answerBet(ben.id, toBen.id, Answer.ACCEPT).attempt,
          bets.answerBet(cleo.id, toCleo.id, Answer.ACCEPT).attempt,
        ).parTupled
        money <- balances(stats, ana)
      yield expect(money == List(40)) and
        expect(List(answers._1, answers._2).count(_.isRight) == 1) and
        expect(List(answers._1, answers._2).exists {
          case Left(_: InsufficientBalance) => true
          case _                            => false
        })
  }

  test("the same accept sent twice at once holds the wager only once") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- createBet(bets, ana, ben, 30)
        accept = bets.answerBet(ben.id, bet.id, Answer.ACCEPT).attempt
        answers <- List.fill(5)(accept).parSequence
        money   <- balances(stats, ana, ben)
      yield expect.all(answers.count(_.isRight) == 1, money == List(70, 70))
  }

  // Vote

  test("when both votes name the same winner, the bet is settled and the winner gets the pool") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- activeBet(bets, ana, ben, 30)
        first      <- bets.vote(ana.id, bet.id, ben.id)
        second     <- bets.vote(ben.id, bet.id, ben.id)
        money      <- balances(stats, ana, ben)
      yield expect.all(
        first.bet.status == BetStatus.ACTIVE,
        first.bet.myVote.contains(ben.id),
        second.bet.status == BetStatus.SETTLED,
        second.bet.winnerId.contains(ben.id),
        second.bet.resolvedAt.isDefined,
        money == List(70, 130),
      )
  }

  test("when the votes do not agree, the bet is void and both players get their wager back") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- activeBet(bets, ana, ben, 30)
        void       <- disagree(bets, bet)
        money      <- balances(stats, ana, ben)
      yield expect.all(
        void.status == BetStatus.VOID,
        void.winnerId.isEmpty,
        void.resolvedAt.isDefined,
        money == List(100, 100),
      )
  }

  test("a player who already voted cannot vote again or change the vote") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- activeBet(bets, ana, ben, 30)
        _          <- bets.vote(ana.id, bet.id, ana.id)
        again      <- bets.vote(ana.id, bet.id, ben.id).attempt
        after      <- bets.getBet(ana.id, bet.id)
      yield expect(after.bet.myVote.contains(ana.id)) and
        matches(again) { case Left(_: AlreadyVoted) => success }
  }

  test("nobody can vote on a pending bet or on a settled bet") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        pending    <- createBet(bets, ana, ben, 10)
        onPending  <- bets.vote(ana.id, pending.id, ana.id).attempt
        settled    <- activeBet(bets, ana, ben, 10).flatMap(settle(bets, _, ana))
        onSettled  <- bets.vote(ben.id, settled.id, ben.id).attempt
        money      <- balances(stats, ana, ben)
      yield expect(money == List(110, 90)) and
        matches(onPending) { case Left(_: BetNotActive) => success } and
        matches(onSettled) { case Left(_: BetNotActive) => success }
  }

  test("a bettor who is not a player cannot vote") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        bet              <- activeBet(bets, ana, ben, 10)
        vote             <- bets.vote(cleo.id, bet.id, cleo.id).attempt
      yield matches(vote) { case Left(_: NotFound) => success }
  }

  test("the winner must be one of the two players") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        bet              <- activeBet(bets, ana, ben, 10)
        vote             <- bets.vote(ana.id, bet.id, cleo.id).attempt
        after            <- bets.getBet(ana.id, bet.id)
      yield expect(after.bet.myVote.isEmpty) and
        matches(vote) { case Left(_: NotFound) => success }
  }

  test("each player sees only their own vote") { case SharedResources(auth, friends, _, bets, _) =>
    for
      (ana, ben) <- twoFriends(auth, friends)
      bet        <- activeBet(bets, ana, ben, 10)
      _          <- bets.vote(ana.id, bet.id, ana.id)
      asAna      <- bets.getBet(ana.id, bet.id)
      asBen      <- bets.getBet(ben.id, bet.id)
    yield expect.all(asAna.bet.myVote.contains(ana.id), asBen.bet.myVote.isEmpty)
  }

  test("both second votes sent at once settle the bet only once") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        bet        <- activeBet(bets, ana, ben, 30)
        _     <- (bets.vote(ana.id, bet.id, ana.id), bets.vote(ben.id, bet.id, ana.id)).parTupled
        after <- bets.getBet(ana.id, bet.id)
        money <- balances(stats, ana, ben)
      yield expect.all(after.bet.status == BetStatus.SETTLED, money == List(130, 70))
  }

  // List

  test("a bettor's bets are listed newest first, and can be filtered by status") {
    case SharedResources(auth, friends, _, bets, _) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        first            <- createBet(bets, ana, ben, 10)
        second           <- activeBet(bets, cleo, ana, 10)
        third            <- createBet(bets, ben, ana, 10)
        all              <- bets.listMyBets(ana.id)
        pending          <- bets.listMyBets(ana.id, Some(BetStatus.PENDING))
        active           <- bets.listMyBets(ana.id, Some(BetStatus.ACTIVE))
        bens             <- bets.listMyBets(ben.id)
      yield expect.all(
        all.bets.map(_.id) == List(third.id, second.id, first.id),
        pending.bets.map(_.id) == List(third.id, first.id),
        active.bets.map(_.id) == List(second.id),
        bens.bets.map(_.id) == List(third.id, first.id),
      )
  }
