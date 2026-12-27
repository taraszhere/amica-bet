package ai.amicabet.suite

import java.util.UUID

import ai.amicabet.Players.*
import ai.amicabet.SharedResources
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO
import cats.effect.Resource
import weaver.GlobalRead
import weaver.IOSuite

/** Calls the amicabet-service container over HTTP, with its real database. */
class StatsSuite(global: GlobalRead) extends IOSuite:

  override type Res = SharedResources

  def sharedResource: Resource[IO, SharedResources] =
    global.getOrFailR[SharedResources]()

  private def near(actual: Option[Double], expected: Double) =
    actual.exists(value => math.abs(value - expected) < 0.001)

  test("a new bettor has 100 tokens and empty stats") {
    case SharedResources(auth, _, _, _, stats) =>
      for
        ana     <- register(auth, "Ana")
        balance <- stats.getMyBalance(ana.id)
        mine    <- stats.getMyStats(ana.id)
      yield expect.all(
        balance.bettorId == ana.id,
        balance.balance == 100,
        mine.stats.profit == Profit(0, 0, 0),
        mine.stats.volume == Volume(0, 0),
        mine.stats.record == Record(0, 0, 0),
        mine.stats.headToHead.isEmpty,
        mine.stats.nemesis.isEmpty,
        mine.stats.bestMatchup.isEmpty,
        mine.stats.winRateLowerBound.isEmpty,
        mine.stats.chanceBetterThanCoinFlip == 0.5,
        mine.stats.effectiveFriends.isEmpty,
        mine.stats.streaks == Streaks(longestWin = 0, longestLoss = 0),
        mine.stats.maxDrawdown == 0,
      )
  }

  /**
   * Ana's bets, in the order they end:
   *   - 10 with Ben: Ana wins (100 -> 110)
   *   - 20 with Ben: Ana loses (110 -> 90)
   *   - 5 with Cleo: Ana wins (90 -> 95)
   *   - 10 with Ben: void
   *   - 15 with Cleo: still active, so 15 tokens are held
   *   - 50 with Ben: rejected, so it does not count
   *   - 40 with Cleo, created by Ana: pending, so Ana's 40 tokens are held
   */
  private def anasBets(
      auth: AuthService[IO],
      friends: FriendService[IO],
      bets: BetService[IO],
  ): IO[(Bettor, Bettor, Bettor)] =
    for
      (ana, ben, cleo) <- threeFriends(auth, friends)
      _                <- activeBet(bets, ana, ben, 10).flatMap(settle(bets, _, ana))
      _                <- activeBet(bets, ben, ana, 20).flatMap(settle(bets, _, ben))
      _                <- activeBet(bets, cleo, ana, 5).flatMap(settle(bets, _, ana))
      _                <- activeBet(bets, ana, ben, 10).flatMap(disagree(bets, _))
      _                <- activeBet(bets, ana, cleo, 15)
      rejected         <- createBet(bets, ana, ben, 50)
      _                <- bets.answerBet(ben.id, rejected.id, Answer.REJECT)
      _                <- createBet(bets, ana, cleo, 40)
    yield (ana, ben, cleo)

  test("my stats count only accepted bets, and results in the order they ended") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben, cleo) <- anasBets(auth, friends, bets)
        balance          <- stats.getMyBalance(ana.id)
        mine             <- stats.getMyStats(ana.id).map(_.stats)
      yield expect.all(
        // 100 + won - lost - held
        balance.balance == 100 + 15 - 20 - 55,
        mine.profit == Profit(tokensWon = 15, tokensLost = 20, net = -5),
        mine.volume == Volume(tokensWagered = 60, tokensHeld = 55),
        mine.record.wins == 2,
        mine.record.losses == 1,
        mine.record.voids == 1,
        near(mine.record.winRate, 2.0 / 3),
        near(mine.record.cleanRate, 3.0 / 4),
        mine.headToHead == List(HeadToHead(ben, 1, 1, 1), HeadToHead(cleo, 1, 0, 0)),
        mine.nemesis.contains(ben),
        mine.bestMatchup.contains(cleo),
        near(mine.winRateLowerBound, 0.2077),
        // P(Binomial(4, 0.5) <= 2) = 11 / 16
        mine.chanceBetterThanCoinFlip == 11.0 / 16,
        // 3 accepted bets with Ben and 2 with Cleo: 1 / (0.6^2 + 0.4^2)
        near(mine.effectiveFriends, 1 / 0.52),
        mine.streaks == Streaks(
          longestWin = 1,
          longestLoss = 1,
          current = Some(Streak(StreakResult.WIN, 1)),
        ),
        // From the peak of 110 down to 90
        mine.maxDrawdown == 20,
      )
  }

  test("a friend sees bets played, bets won and the clean rate") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben, _)  <- anasBets(auth, friends, bets)
        anaAsSeenByBen <- stats.getBettorStats(ben.id, ana.id).map(_.stats)
        benAsSeenByAna <- stats.getBettorStats(ana.id, ben.id).map(_.stats)
      yield expect.all(
        anaAsSeenByBen.played == 4,
        anaAsSeenByBen.won == 2,
        near(anaAsSeenByBen.cleanRate, 3.0 / 4),
        // Ben: 3 finished bets with Ana, won 1, one void
        benAsSeenByAna.played == 3,
        benAsSeenByAna.won == 1,
        near(benAsSeenByAna.cleanRate, 2.0 / 3),
      )
  }

  test("a friend with no finished bets has no clean rate") {
    case SharedResources(auth, friends, _, _, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        seen       <- stats.getBettorStats(ana.id, ben.id).map(_.stats)
      yield expect(seen == BettorStats(played = 0, won = 0, cleanRate = None))
  }

  test("only friends can see a bettor's stats") {
    case SharedResources(auth, friends, _, _, stats) =>
      for
        (_, ben, cleo) <- threeFriends(auth, friends)
        stranger       <- register(auth, "Dan")
        byCleo         <- stats.getBettorStats(cleo.id, ben.id).attempt
        byStranger     <- stats.getBettorStats(stranger.id, ben.id).attempt
      yield matches(byCleo) { case Left(_: NotFriends) => success } and
        matches(byStranger) { case Left(_: NotFriends) => success }
  }

  test("stats of an unknown bettor fail with NotFound") {
    case SharedResources(auth, _, _, _, stats) =>
      for
        ana  <- register(auth, "Ana")
        seen <- stats.getBettorStats(ana.id, BettorId(UUID.randomUUID())).attempt
      yield matches(seen) { case Left(_: NotFound) => success }
  }
