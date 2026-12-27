package ai.amicabet.service

import ai.amicabet.domain.Result
import ai.amicabet.domain.StatsMath
import ai.amicabet.repository.BetRepository
import ai.amicabet.repository.BettorRepository
import ai.amicabet.repository.FriendRepository
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO

/** Stats are calculated from the bettor's bets on each call. Nothing is stored. */
final class StatsServiceImpl(
    bets: BetRepository[IO],
    bettors: BettorRepository[IO],
    friends: FriendRepository[IO],
) extends StatsService[IO]:

  import StatsServiceImpl.*

  /** HTTP GET /me/balance */
  def getMyBalance(callerId: BettorId): IO[GetMyBalanceOutput] =
    bettors.balance(callerId).map(GetMyBalanceOutput(callerId, _))

  /** HTTP GET /me/stats */
  def getMyStats(callerId: BettorId): IO[GetMyStatsOutput] =
    bets.list(callerId, status = None).map(all => GetMyStatsOutput(myStats(callerId, all)))

  /** HTTP GET /bettors/{bettorId}/stats: only friends of the bettor can see them. */
  def getBettorStats(callerId: BettorId, bettorId: BettorId): IO[GetBettorStatsOutput] =
    for
      exists <- friends.bettorExists(bettorId)
      _      <- IO.raiseUnless(exists)(NotFound("No bettor with this id"))
      friend <- friends.areFriends(callerId, bettorId)
      _      <- IO.raiseUnless(friend)(NotFriends("Only friends can see these stats"))
      all    <- bets.list(bettorId, status = None)
    yield GetBettorStatsOutput(bettorStats(bettorId, all))

object StatsServiceImpl:

  /** A settled or void bet, seen by one bettor. */
  private case class Finished(friend: Bettor, wager: Int, result: Result):

    /** What the bet did to the bettor's tokens. */
    def tokenChange: Int =
      result match
        case Result.Win  => wager
        case Result.Loss => -wager
        case Result.Void => 0

  private val accepted = Set[BetStatus](BetStatus.ACTIVE, BetStatus.SETTLED, BetStatus.VOID)

  private def friendOf(bettorId: BettorId, bet: Bet): Bettor =
    if bet.creator.id == bettorId then bet.opponent else bet.creator

  /** The bettor's settled and void bets, oldest result first. */
  private def finished(bettorId: BettorId, bets: List[Bet]): List[Finished] =
    bets
      .filter(bet => bet.status == BetStatus.SETTLED || bet.status == BetStatus.VOID)
      .sortBy(_.resolvedAt.map(at => (at.value.epochSecond, at.value.nano)))
      .map { bet =>
        val result =
          if bet.status == BetStatus.VOID then Result.Void
          else if bet.winnerId.contains(bettorId) then Result.Win
          else Result.Loss
        Finished(friendOf(bettorId, bet), bet.wager.value, result)
      }

  /** part / whole, missing when there is nothing to count. */
  private def rate(part: Int, whole: Int): Option[Double] =
    Option.when(whole > 0)(part.toDouble / whole)

  private def count(results: List[Finished], result: Result): Int =
    results.count(_.result == result)

  def bettorStats(bettorId: BettorId, bets: List[Bet]): BettorStats =
    val done = finished(bettorId, bets)
    val wins = count(done, Result.Win)
    val void = count(done, Result.Void)
    BettorStats(played = done.size, won = wins, cleanRate = rate(done.size - void, done.size))

  def myStats(bettorId: BettorId, bets: List[Bet]): MyStats =
    val done    = finished(bettorId, bets)
    val results = done.map(_.result)
    val wins    = count(done, Result.Win)
    val losses  = count(done, Result.Loss)
    val voids   = count(done, Result.Void)

    val tokensWon  = done.filter(_.result == Result.Win).map(_.wager).sum
    val tokensLost = done.filter(_.result == Result.Loss).map(_.wager).sum

    val acceptedBets = bets.filter(bet => accepted.contains(bet.status))
    // The bettor's wager is held from when they join the bet until it ends
    val held = bets.filter { bet =>
      bet.status == BetStatus.ACTIVE ||
      (bet.status == BetStatus.PENDING && bet.creator.id == bettorId)
    }
    val volume = Volume(
      tokensWagered = acceptedBets.map(_.wager.value).sum,
      tokensHeld = held.map(_.wager.value).sum,
    )

    // Sorted by name, so ties for nemesis and best matchup always pick the same friend
    val byFriend = done.groupBy(_.friend).toList.sortBy((friend, _) => friend.displayName.value)
    val headToHead = byFriend.map { (friend, withFriend) =>
      HeadToHead(
        friend,
        wins = count(withFriend, Result.Win),
        losses = count(withFriend, Result.Loss),
        voids = count(withFriend, Result.Void),
      )
    }
    val netByFriend =
      byFriend.map((friend, withFriend) => (friend, withFriend.map(_.tokenChange).sum))

    MyStats(
      profit = Profit(tokensWon, tokensLost, net = tokensWon - tokensLost),
      volume = volume,
      record = Record(
        wins,
        losses,
        voids,
        winRate = rate(wins, wins + losses),
        cleanRate = rate(wins + losses, done.size),
      ),
      headToHead = headToHead,
      nemesis = netByFriend.filter(_._2 < 0).minByOption(_._2).map(_._1),
      bestMatchup = netByFriend.filter(_._2 > 0).maxByOption(_._2).map(_._1),
      winRateLowerBound = StatsMath.winRateLowerBound(wins, losses),
      chanceBetterThanCoinFlip = StatsMath.chanceBetterThanCoinFlip(wins, losses),
      effectiveFriends = StatsMath.effectiveFriends(
        acceptedBets.groupBy(friendOf(bettorId, _)).values.map(_.size).toList
      ),
      streaks = Streaks(
        longestWin = StatsMath.longestStreak(results, Result.Win),
        longestLoss = StatsMath.longestStreak(results, Result.Loss),
        current = StatsMath.currentStreak(results).map { (result, length) =>
          Streak(if result == Result.Win then StreakResult.WIN else StreakResult.LOSS, length)
        },
      ),
      maxDrawdown = StatsMath.maxDrawdown(done.map(_.tokenChange).filter(_ != 0)),
    )
