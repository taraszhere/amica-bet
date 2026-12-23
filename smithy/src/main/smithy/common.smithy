$version: "2"

namespace amicabet.api

use alloy#uuidFormat

/// Adds the id of the calling bettor. KrakenD sets the X-Bettor-Id header from the JWT,
/// so the API never takes the caller from the request body.
@mixin
structure CallerInput {
    @required
    @httpHeader("X-Bettor-Id")
    callerId: BettorId
}

@uuidFormat
string BettorId

@uuidFormat
string BetId

@length(min: 3, max: 254)
string Email

@length(min: 1, max: 50)
string DisplayName

@length(min: 8, max: 128)
@sensitive
string Password

@timestampFormat("date-time")
timestamp DateTime

/// What the other side says to a friend request or a bet.
enum Answer {
    ACCEPT = "accept"
    REJECT = "reject"
}

/// The public view of a bettor: id and display name only.
structure Bettor {
    @required
    id: BettorId

    @required
    displayName: DisplayName
}

list BettorList {
    member: Bettor
}

/// Any failure the server did not expect. Every service can return it.
@error("server")
@httpError(500)
structure UnknownError {
    @required
    message: String
}

@error("client")
@httpError(401)
structure Unauthorized {
    @required
    message: String
}

@error("client")
@httpError(404)
structure NotFound {
    @required
    message: String
}

@error("client")
@httpError(403)
structure NotFriends {
    @required
    message: String
}

@error("client")
@httpError(409)
structure InsufficientBalance {
    @required
    message: String
}

@error("client")
@httpError(409)
structure BetNotPending {
    @required
    message: String
}

@error("client")
@httpError(409)
structure BetNotActive {
    @required
    message: String
}

@error("client")
@httpError(409)
structure AlreadyVoted {
    @required
    message: String
}

@error("client")
@httpError(409)
structure EmailTaken {
    @required
    message: String
}
