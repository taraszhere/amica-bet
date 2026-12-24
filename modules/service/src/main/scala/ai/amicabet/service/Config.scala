package ai.amicabet.service

import cats.effect.IO

final case class DatabaseConfig(
    host: String,
    port: Int,
    user: String,
    password: String,
    name: String,
)

/** @param jwtPrivateKey RSA private key in PKCS#8 PEM format, used to sign the JWT. */
final case class Config(database: DatabaseConfig, jwtPrivateKey: String)

object Config:

  /** Reads every setting from an environment variable. Fails at startup if one is missing. */
  def fromEnv: IO[Config] =
    for
      host     <- env("DB_HOST")
      port     <- env("DB_PORT")
      user     <- env("DB_USER")
      password <- env("DB_PASSWORD")
      name     <- env("DB_NAME")
      key      <- env("JWT_PRIVATE_KEY")
    yield Config(DatabaseConfig(host, port.toInt, user, password, name), key)

  private def env(name: String): IO[String] =
    IO(sys.env.get(name)).flatMap {
      case Some(value) => IO.pure(value)
      case None        => IO.raiseError(RuntimeException(s"Missing environment variable $name"))
    }
