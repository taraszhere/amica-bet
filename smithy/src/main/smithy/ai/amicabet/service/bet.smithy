$version: "2"

namespace ai.amicabet.service

use alloy#simpleRestJson
use ai.amicabet.common#AlreadyVoted
use ai.amicabet.common#Answer
use ai.amicabet.common#BetId
use ai.amicabet.common#BetNotActive
use ai.amicabet.common#BetNotPending
use ai.amicabet.common#Bettor
use ai.amicabet.common#BettorId
use ai.amicabet.common#CallerInput
use ai.amicabet.common#DateTime
use ai.amicabet.common#InsufficientBalance
use ai.amicabet.common#NotFound
use ai.amicabet.common#NotFriends
use ai.amicabet.common#UnknownError

@simpleRestJson
service BetService {
    operations: [CreateBet, AnswerBet, Vote, GetBet, ListMyBets]
    errors: [UnknownError]
}

/// The caller challenges a friend. The bet starts as pending.
@http(method: "POST", uri: "/bets", code: 201)
operation CreateBet {
    input := with [CallerInput] {
        @required
        opponentId: BettorId

        @required
        title: Title

        description: Description

        @required
        wager: Wager
    }

    output := {
        @required
        bet: Bet
    }

    errors: [NotFound, NotFriends, InsufficientBalance]
}

/// The opponent accepts or rejects. Accepting holds the wager from both players.
@idempotent
@http(method: "PUT", uri: "/bets/{betId}/answer")
operation AnswerBet {
    input := with [CallerInput] {
        @required
        @httpLabel
        betId: BetId

        @required
        answer: Answer
    }

    output := {
        @required
        bet: Bet
    }

    errors: [NotFound, BetNotPending, InsufficientBalance]
}

/// A player names the winner. The second vote settles the bet or makes it void.
@http(method: "POST", uri: "/bets/{betId}/votes")
operation Vote {
    input := with [CallerInput] {
        @required
        @httpLabel
        betId: BetId

        @required
        winnerId: BettorId
    }

    output := {
        @required
        bet: Bet
    }

    errors: [NotFound, BetNotActive, AlreadyVoted]
}

/// One bet, for its two players only.
@readonly
@http(method: "GET", uri: "/bets/{betId}")
operation GetBet {
    input := with [CallerInput] {
        @required
        @httpLabel
        betId: BetId
    }

    output := {
        @required
        bet: Bet
    }

    errors: [NotFound]
}

/// The caller's bets, newest first, filtered by status if given.
@readonly
@http(method: "GET", uri: "/bets")
operation ListMyBets {
    input := with [CallerInput] {
        @httpQuery("status")
        status: BetStatus
    }

    output := {
        @required
        bets: BetList
    }
}

@length(min: 1, max: 100)
string Title

@length(max: 1000)
string Description

@range(min: 1)
integer Wager

enum BetStatus {
    PENDING = "pending"
    REJECTED = "rejected"
    ACTIVE = "active"
    SETTLED = "settled"
    VOID = "void"
}

structure Bet {
    @required
    id: BetId

    @required
    title: Title

    description: Description

    @required
    wager: Wager

    @required
    status: BetStatus

    @required
    creator: Bettor

    @required
    opponent: Bettor

    /// The caller's vote, if they voted.
    myVote: BettorId

    /// Set when the bet is settled.
    winnerId: BettorId

    @required
    createdAt: DateTime

    /// Set when the bet becomes settled or void.
    resolvedAt: DateTime
}

list BetList {
    member: Bet
}
