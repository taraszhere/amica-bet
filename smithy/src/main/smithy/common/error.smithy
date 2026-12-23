$version: "2"

namespace amicabet.api.common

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
