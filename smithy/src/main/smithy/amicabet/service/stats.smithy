$version: "2"

namespace amicabet.service

use alloy#simpleRestJson
use amicabet.common#Bettor
use amicabet.common#BettorId
use amicabet.common#CallerInput
use amicabet.common#NotFound
use amicabet.common#NotFriends
use amicabet.common#UnknownError

/// Rates are numbers from 0 to 1. A rate is missing when it has no bets to count.
@simpleRestJson
service StatsService {
    operations: [GetMyBalance, GetMyStats, GetBettorStats]
    errors: [UnknownError]
}

/// The caller's balance, shown in the top right corner of every page.
@readonly
@http(method: "GET", uri: "/me/balance")
operation GetMyBalance {
    input := with [CallerInput] {}

    output := {
        @required
        bettorId: BettorId

        @required
        balance: Integer
    }
}

/// The caller's own stats, with more detail than friends can see.
@readonly
@http(method: "GET", uri: "/me/stats")
operation GetMyStats {
    input := with [CallerInput] {}

    output := {
        @required
        stats: MyStats
    }
}

/// A friend's stats. Only friends of that bettor can see them.
@readonly
@http(method: "GET", uri: "/bettors/{bettorId}/stats")
operation GetBettorStats {
    input := with [CallerInput] {
        @required
        @httpLabel
        bettorId: BettorId
    }

    output := {
        @required
        stats: BettorStats
    }

    errors: [NotFound, NotFriends]
}

/// What friends see.
structure BettorStats {
    /// Settled and void bets.
    @required
    played: Integer

    @required
    won: Integer

    /// Settled bets divided by settled and void bets.
    cleanRate: Double
}

structure MyStats {
    @required
    profit: Profit

    @required
    volume: Volume

    @required
    record: Record

    /// One row for each friend the caller has a settled or void bet with.
    @required
    headToHead: HeadToHeadList

    /// The friend the caller lost the most tokens to.
    nemesis: Bettor

    /// The friend the caller won the most tokens from.
    bestMatchup: Bettor

    /// Wilson score lower bound of the win rate, at 95% confidence:
    /// "you win at least this share of your bets".
    winRateLowerBound: Double

    /// The chance that the caller's true win rate is above 50%, from a Beta(1, 1) prior.
    /// It is 0.5 with no decided bets.
    @required
    chanceBetterThanCoinFlip: Double

    /// Effective number of friends the caller bets with (inverse Simpson index).
    effectiveFriends: Double

    @required
    streaks: Streaks

    /// The largest drop in tokens from a peak balance to a later low,
    /// replaying results in resolvedAt order from the 100 start tokens.
    @required
    maxDrawdown: Integer
}

structure Profit {
    /// Sum of the wagers of bets won.
    @required
    tokensWon: Integer

    /// Sum of the wagers of bets lost.
    @required
    tokensLost: Integer

    /// tokensWon minus tokensLost.
    @required
    net: Integer
}

structure Volume {
    /// Sum of the wagers of active, settled and void bets.
    @required
    tokensWagered: Integer

    /// Sum of the caller's wagers held now: active bets, and pending bets the caller created.
    @required
    tokensHeld: Integer
}

structure Record {
    @required
    wins: Integer

    @required
    losses: Integer

    @required
    voids: Integer

    /// wins / (wins + losses)
    winRate: Double

    /// (wins + losses) / (wins + losses + voids)
    cleanRate: Double
}

list HeadToHeadList {
    member: HeadToHead
}

structure HeadToHead {
    @required
    friend: Bettor

    @required
    wins: Integer

    @required
    losses: Integer

    @required
    voids: Integer
}

/// Streaks count settled bets in resolvedAt order. Void bets are skipped.
structure Streaks {
    /// Missing when the caller has no settled bets.
    current: Streak

    @required
    longestWin: Integer

    @required
    longestLoss: Integer
}

structure Streak {
    @required
    result: StreakResult

    @required
    length: Integer
}

/// How a settled or void bet ended for one player.
enum BetResult {
    WIN = "win"
    LOSS = "loss"
    VOID = "void"
}

enum StreakResult {
    WIN = "win"
    LOSS = "loss"
}
