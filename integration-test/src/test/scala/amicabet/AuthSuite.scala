package amicabet

import java.util.UUID

import amicabet.api.AuthService
import amicabet.api.common.DisplayName
import amicabet.api.common.Email
import amicabet.api.common.EmailTaken
import amicabet.api.common.Password
import amicabet.api.common.Unauthorized
import amicabet.service.AuthServiceImpl
import amicabet.service.BettorRepository
import amicabet.service.Routes
import amicabet.service.Tokens
import cats.effect.IO
import cats.effect.Resource
import com.nimbusds.jose.crypto.RSASSAVerifier
import com.nimbusds.jose.jwk.RSAKey
import com.nimbusds.jose.util.Base64URL
import com.nimbusds.jwt.SignedJWT
import org.http4s.client.Client
import skunk.codec.all.*
import skunk.implicits.*
import smithy4s.http4s.SimpleRestJsonBuilder
import weaver.GlobalRead
import weaver.IOSuite

/** Calls AuthService over HTTP in memory, with the real routes and database. No KrakenD. */
class AuthSuite(global: GlobalRead) extends IOSuite:

  final case class Res(auth: AuthService[IO], db: SkunkClient)

  def sharedResource: Resource[IO, Res] =
    for
      db     <- global.getOrFailR[SkunkClient]()
      tokens <- Resource.eval(Tokens.generate)
      routes <- Routes.make(AuthServiceImpl(BettorRepository.skunk(db.session), tokens))
      auth <- SimpleRestJsonBuilder(AuthService)
        .client(Client.fromHttpApp(routes.orNotFound))
        .resource
    yield Res(auth, db)

  private val password = Password("correct horse battery")

  /** A new email for each test, so tests do not share bettors. */
  private def newEmail: Email = Email(s"${UUID.randomUUID()}@example.com")

  test("register creates a bettor with 100 tokens and a hashed password") { res =>
    val email = newEmail
    val select = sql"""
      SELECT email, display_name, password_hash, balance
      FROM bettor
      WHERE id = $uuid
    """.query(text *: text *: text *: int4)

    for
      output <- res.auth.register(email, DisplayName("Ana"), password)
      row    <- res.db.session.use(_.unique(select)(output.bettor.id.value))
      (storedEmail, displayName, hash, balance) = row
    yield expect.all(
      output.bettor.displayName == DisplayName("Ana"),
      storedEmail == email.value,
      displayName == "Ana",
      balance == 100,
      hash.startsWith("$2a$"),
    )
  }

  test("register with an email that is taken fails with EmailTaken") { res =>
    val email = newEmail
    for
      _      <- res.auth.register(email, DisplayName("Ana"), password)
      second <- res.auth.register(email, DisplayName("Other Ana"), password).attempt
    yield matches(second) { case Left(_: EmailTaken) => success }
  }

  test("login sets a JWT cookie that the JWKS key verifies, with the bettor id in sub") { res =>
    val email = newEmail
    for
      registered <- res.auth.register(email, DisplayName("Ana"), password)
      login      <- res.auth.login(email, password)
      jwks       <- res.auth.getJwks()
      token = tokenFrom(login.setCookie)
      jwt   = SignedJWT.parse(token)
    yield expect.all(
      login.setCookie.startsWith("amicabet_token="),
      login.setCookie.contains("HttpOnly"),
      jwks.keys.size == 1,
      jwt.getHeader.getKeyID == jwks.keys.head.kid,
      jwt.verify(RSASSAVerifier(publicKey(jwks.keys.head))),
      jwt.getJWTClaimsSet.getSubject == registered.bettor.id.value.toString,
    )
  }

  test("login ignores the case of the email") { res =>
    val email = Email(s"Ana-${UUID.randomUUID()}@Example.com")
    for
      _     <- res.auth.register(email, DisplayName("Ana"), password)
      login <- res.auth.login(Email(email.value.toLowerCase), password)
    yield expect(login.setCookie.startsWith("amicabet_token="))
  }

  test("login with a wrong password fails with Unauthorized") { res =>
    val email = newEmail
    for
      _     <- res.auth.register(email, DisplayName("Ana"), password)
      login <- res.auth.login(email, Password("wrong password")).attempt
    yield matches(login) { case Left(_: Unauthorized) => success }
  }

  test("login with an unknown email fails with Unauthorized") { res =>
    res.auth.login(newEmail, password).attempt.map { login =>
      matches(login) { case Left(_: Unauthorized) => success }
    }
  }

  test("logout clears the JWT cookie") { res =>
    res.auth.logout().map { logout =>
      expect(logout.setCookie.startsWith("amicabet_token=; Max-Age=0"))
    }
  }

  /** The token is the cookie value: the text between `amicabet_token=` and the first `;`. */
  private def tokenFrom(setCookie: String): String =
    setCookie.stripPrefix("amicabet_token=").takeWhile(_ != ';')

  private def publicKey(jwk: amicabet.api.Jwk): RSAKey =
    RSAKey.Builder(Base64URL(jwk.n), Base64URL(jwk.e)).build()
