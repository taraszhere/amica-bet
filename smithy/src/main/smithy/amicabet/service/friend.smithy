$version: "2"

namespace amicabet.service

use alloy#simpleRestJson
use amicabet.common#Answer
use amicabet.common#Bettor
use amicabet.common#BettorId
use amicabet.common#BettorList
use amicabet.common#CallerInput
use amicabet.common#Email
use amicabet.common#NotFound
use amicabet.common#UnknownError

@simpleRestJson
service FriendService {
    operations: [SearchBettor, SendFriendRequest, ListFriendRequests, AnswerFriendRequest, ListFriends]
    errors: [UnknownError]
}

/// Finds a bettor by exact email. Returns id and display name only.
@readonly
@http(method: "GET", uri: "/bettors")
operation SearchBettor {
    input := with [CallerInput] {
        @required
        @httpQuery("email")
        email: Email
    }

    output := {
        @required
        bettor: Bettor
    }

    errors: [NotFound]
}

@http(method: "POST", uri: "/friend-requests", code: 201)
operation SendFriendRequest {
    input := with [CallerInput] {
        @required
        receiverId: BettorId
    }

    errors: [NotFound]
}

/// My pending incoming requests.
@readonly
@http(method: "GET", uri: "/friend-requests")
operation ListFriendRequests {
    input := with [CallerInput] {}

    output := {
        @required
        senders: BettorList
    }
}

@idempotent
@http(method: "PUT", uri: "/friend-requests/{senderId}", code: 204)
operation AnswerFriendRequest {
    input := with [CallerInput] {
        @required
        @httpLabel
        senderId: BettorId

        @required
        answer: Answer
    }

    errors: [NotFound]
}

/// My accepted friends.
@readonly
@http(method: "GET", uri: "/friends")
operation ListFriends {
    input := with [CallerInput] {}

    output := {
        @required
        friends: BettorList
    }
}
