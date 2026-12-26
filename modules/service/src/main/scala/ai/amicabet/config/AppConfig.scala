package ai.amicabet.config

import cats.effect.IO
import io.circe.Decoder
import io.circe.config.parser

/** @param jwtPrivateKey RSA private key in PKCS#8 PEM format, used to sign the JWT. */
final case class AppConfig(database: DatabaseConfig, jwtPrivateKey: String) derives Decoder

object AppConfig:
  def load: IO[AppConfig] = parser.decodeF[IO, AppConfig]()
