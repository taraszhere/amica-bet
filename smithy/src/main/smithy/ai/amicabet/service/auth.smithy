$version: "2"

namespace ai.amicabet.service

use alloy#simpleRestJson
use ai.amicabet.common#Bettor
use ai.amicabet.common#DisplayName
use ai.amicabet.common#Email
use ai.amicabet.common#EmailTaken
use ai.amicabet.common#Password
use ai.amicabet.common#Unauthorized
use ai.amicabet.common#UnknownError

/// Public routes: KrakenD lets these through without a JWT.
@simpleRestJson
service AuthService {
    operations: [Register, Login, Logout, GetJwks]
    errors: [UnknownError]
}

/// Creates a bettor with a balance of 100 tokens.
@http(method: "POST", uri: "/auth/register", code: 201)
operation Register {
    input := {
        @required
        email: Email

        @required
        displayName: DisplayName

        @required
        password: Password
    }

    output := {
        @required
        bettor: Bettor
    }

    errors: [EmailTaken]
}

/// Checks the password and sets the JWT in an httpOnly cookie.
@http(method: "POST", uri: "/auth/login", code: 204)
operation Login {
    input := {
        @required
        email: Email

        @required
        password: Password
    }

    output := {
        @required
        @httpHeader("Set-Cookie")
        setCookie: String
    }

    errors: [Unauthorized]
}

/// Clears the JWT cookie.
@http(method: "POST", uri: "/auth/logout", code: 204)
operation Logout {
    output := {
        @required
        @httpHeader("Set-Cookie")
        setCookie: String
    }
}

/// The public key that KrakenD uses to check the JWT signature.
@readonly
@http(method: "GET", uri: "/.well-known/jwks.json")
operation GetJwks {
    output := {
        @required
        keys: JwkList
    }
}

list JwkList {
    member: Jwk
}

/// One RSA public key, in JSON Web Key format (RFC 7517).
structure Jwk {
    @required
    kty: String

    @required
    kid: String

    @required
    use: String

    @required
    alg: String

    /// Modulus, base64url.
    @required
    n: String

    /// Exponent, base64url.
    @required
    e: String
}
