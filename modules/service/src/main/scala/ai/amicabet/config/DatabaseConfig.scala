package ai.amicabet.config

import io.circe.Decoder

final case class DatabaseConfig(
    host: String,
    port: Int,
    user: String,
    password: String,
    name: String,
) derives Decoder
