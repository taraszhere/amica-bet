package amicabet.service

import java.util.UUID

import amicabet.api.AuthService
import amicabet.api.GetJwksOutput
import amicabet.api.LoginOutput
import amicabet.api.LogoutOutput
import amicabet.api.RegisterOutput
import amicabet.api.common.Bettor
import amicabet.api.common.BettorId
import amicabet.api.common.DisplayName
import amicabet.api.common.Email
import amicabet.api.common.EmailTaken
import amicabet.api.common.Password
import amicabet.api.common.Unauthorized
import cats.effect.IO

final class AuthServiceImpl(bettors: BettorRepository[IO], tokens: Tokens) extends AuthService[IO]:

  def register(email: Email, displayName: DisplayName, password: Password): IO[RegisterOutput] =
    for
      id      <- IO.randomUUID
      hash    <- Passwords.hash(password.value)
      created <- bettors.create(id, normalize(email), displayName.value, hash)
      _       <- IO.raiseUnless(created)(EmailTaken("A bettor with this email already exists"))
    yield RegisterOutput(Bettor(BettorId(id), displayName))

  def login(email: Email, password: Password): IO[LoginOutput] =
    for
      credentials <- bettors.findCredentials(normalize(email))
      bettorId    <- checkPassword(password, credentials)
      token       <- tokens.issue(bettorId)
    yield LoginOutput(setCookie = AuthCookie.withToken(token))

  def logout(): IO[LogoutOutput] =
    IO.pure(LogoutOutput(setCookie = AuthCookie.cleared))

  def getJwks(): IO[GetJwksOutput] =
    IO.pure(GetJwksOutput(keys = List(tokens.jwk)))

  /** The same error for an unknown email and a wrong password, so nobody can tell them apart. */
  private val wrongLogin = Unauthorized("Wrong email or password")

  private def checkPassword(password: Password, credentials: Option[Credentials]): IO[UUID] =
    credentials match
      case None => IO.raiseError(wrongLogin)
      case Some(Credentials(bettorId, hash)) =>
        Passwords.matches(password.value, hash).flatMap { ok =>
          if ok then IO.pure(bettorId) else IO.raiseError(wrongLogin)
        }

  /** Emails are stored in lower case, so Ana@Example.com and ana@example.com are one bettor. */
  private def normalize(email: Email): String = email.value.trim.toLowerCase

/** The Set-Cookie values for the JWT. KrakenD reads the token from this cookie. */
object AuthCookie:

  val name = "amicabet_token"

  private val flags = "Path=/; HttpOnly; Secure; SameSite=Strict"

  def withToken(token: String): String =
    s"$name=$token; Max-Age=${Tokens.lifetime.toSeconds}; $flags"

  val cleared: String = s"$name=; Max-Age=0; $flags"
