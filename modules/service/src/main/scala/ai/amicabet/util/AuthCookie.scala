package ai.amicabet.util

/** The Set-Cookie values for the JWT. KrakenD reads the token from this cookie. */
object AuthCookie:

  val name = "amicabet_token"

  private val flags = "Path=/; HttpOnly; Secure; SameSite=Strict"

  def withToken(token: String): String =
    s"$name=$token; Max-Age=${Tokens.lifetime.toSeconds}; $flags"

  val cleared: String = s"$name=; Max-Age=0; $flags"
