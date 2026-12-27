package ai.amicabet.domain

import ai.amicabet.domain.StatsMath.*
import amicabet.service.BetResult.*
import weaver.FunSuite

object StatsMathSuite extends FunSuite:

  private def near(actual: Double, expected: Double) = math.abs(actual - expected) < 0.001

  test("Wilson lower bound: 7-3 gives about 0.40, and it is missing with no decided bets") {
    expect.all(
      winRateLowerBound(7, 3).exists(near(_, 0.3968)),
      winRateLowerBound(1, 0).exists(near(_, 0.2065)),
      winRateLowerBound(0, 0).isEmpty,
    )
  }

  test("chance better than a coin flip: 0-0 is 0.5, 1-0 is 0.75, 7-3 is about 0.89") {
    expect.all(
      chanceBetterThanCoinFlip(0, 0) == 0.5,
      chanceBetterThanCoinFlip(1, 0) == 0.75,
      near(chanceBetterThanCoinFlip(7, 3), 1816.0 / 2048),
      near(chanceBetterThanCoinFlip(3, 7), 1 - 1816.0 / 2048),
    )
  }

  test("chance better than a coin flip stays exact with thousands of bets") {
    expect.all(
      near(chanceBetterThanCoinFlip(2000, 2000), 0.5),
      chanceBetterThanCoinFlip(3000, 1000) > 0.999,
    )
  }

  test("effective friends: 6, 3 and 1 bets gives about 2.2, one friend gives 1") {
    expect.all(
      effectiveFriends(List(6, 3, 1)).exists(near(_, 100.0 / 46)),
      effectiveFriends(List(4)).contains(1.0),
      effectiveFriends(Nil).isEmpty,
    )
  }

  test("streaks skip void bets") {
    val results = List(WIN, WIN, LOSS, WIN, VOID, WIN, WIN, LOSS, LOSS)
    expect.all(
      currentStreak(results) == Some((LOSS, 2)),
      currentStreak(List(LOSS, WIN, VOID)) == Some((WIN, 1)),
      longestStreak(results, WIN) == 3,
      longestStreak(results, LOSS) == 2,
    )
  }

  test("streaks with no decided bets") {
    expect.all(
      currentStreak(List(VOID)).isEmpty,
      longestStreak(Nil, WIN) == 0,
    )
  }

  test("max drawdown is the largest drop from a peak to a later low") {
    // 100 -> 120 -> 90 -> 80 -> 130 -> 110: the largest drop is 120 to 80
    expect.all(
      maxDrawdown(List(20, -30, -10, 50, -20)) == 40,
      maxDrawdown(List(-10, -5)) == 15,
      maxDrawdown(List(10, 10)) == 0,
      maxDrawdown(Nil) == 0,
    )
  }
