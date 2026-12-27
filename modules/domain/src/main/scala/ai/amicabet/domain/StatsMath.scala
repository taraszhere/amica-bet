package ai.amicabet.domain

import amicabet.service.BetResult

/**
 * The math behind GET /me/stats. Formulas and examples are in stats-research.md.
 *
 * Results passed as a list are in resolvedAt order, oldest first.
 */
object StatsMath:

  /** Every bettor starts with this many tokens. */
  val StartTokens = 100

  /** z for 95% confidence. */
  private val Z = 1.96

  /**
   * Wilson score lower bound of the win rate at 95% confidence. Missing with no decided bets.
   * Example: 7 wins and 3 losses gives about 0.40.
   */
  def winRateLowerBound(wins: Int, losses: Int): Option[Double] =
    val n = wins + losses
    Option.when(n > 0) {
      val p      = wins.toDouble / n
      val zz     = Z * Z
      val centre = p + zz / (2 * n)
      val margin = Z * math.sqrt((p * (1 - p) + zz / (4 * n)) / n)
      (centre - margin) / (1 + zz / n)
    }

  /**
   * The chance that the true win rate is above 50%, from a flat Beta(1, 1) prior. With this prior
   * it equals P(Binomial(n + 1, 0.5) <= wins). Examples: 0-0 gives 0.5, 1-0 gives 0.75.
   */
  def chanceBetterThanCoinFlip(wins: Int, losses: Int): Double =
    val m = wins + losses + 1
    // m choose 0, m choose 1, ..., m choose wins, each from the one before
    val chooses = (0 until wins).scanLeft(BigInt(1))((choose, k) => choose * (m - k) / (k + 1))
    (BigDecimal(chooses.sum) / BigDecimal(BigInt(2).pow(m))).toDouble

  /**
   * Effective number of friends (inverse Simpson index) from the number of bets with each friend.
   * Missing with no bets. Example: 6, 3 and 1 bets gives about 2.2.
   */
  def effectiveFriends(betsPerFriend: List[Int]): Option[Double] =
    val total = betsPerFriend.sum
    Option.when(total > 0) {
      val shares = betsPerFriend.map(_.toDouble / total)
      1 / shares.map(s => s * s).sum
    }

  /** The latest run of wins or losses, with its length. Void bets are skipped. */
  def currentStreak(results: List[BetResult]): Option[(BetResult, Int)] =
    val decided = results.filter(_ != BetResult.VOID)
    decided.lastOption.map(last => (last, decided.reverse.takeWhile(_ == last).size))

  /** The longest run of `result`. Void bets are skipped. */
  def longestStreak(results: List[BetResult], result: BetResult): Int =
    val runs = results
      .filter(_ != BetResult.VOID)
      .foldLeft(List(0)) { (runs, next) =>
        if next == result then (runs.head + 1) :: runs.tail else 0 :: runs
      }
    runs.max

  /**
   * The largest drop in tokens from a peak to a later low, replaying each token change (+wager for a
   * win, -wager for a loss) from the start tokens.
   */
  def maxDrawdown(tokenChanges: List[Int]): Int =
    val balances = tokenChanges.scanLeft(StartTokens)(_ + _)
    val peaks    = balances.scanLeft(StartTokens)(math.max).tail
    peaks.zip(balances).map((peak, balance) => peak - balance).max
