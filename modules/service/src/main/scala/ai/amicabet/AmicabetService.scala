package ai.amicabet

import ai.amicabet.config.AppConfig
import ai.amicabet.repository.BettorRepository
import ai.amicabet.repository.Database
import ai.amicabet.routes.Routes
import ai.amicabet.service.AuthServiceImpl
import ai.amicabet.util.Tokens
import cats.effect.IO
import cats.effect.IOApp
import cats.effect.Resource
import com.comcast.ip4s.*
import org.http4s.ember.server.EmberServerBuilder
import org.http4s.server.Server

/** Runs the API on port 8080. Only KrakenD can reach it. */
object AmicabetService extends IOApp.Simple:

  def run: IO[Unit] = server.useForever

  private val server: Resource[IO, Server] =
    for
      config  <- Resource.eval(AppConfig.load)
      _       <- Resource.eval(Database.migrate(config.database))
      session <- Database.sessionPool(config.database)
      tokens  <- Resource.eval(Tokens.fromPem(config.jwtPrivateKey))
      routes  <- Routes.make(AuthServiceImpl(BettorRepository.skunk(session), tokens))
      server <- EmberServerBuilder
        .default[IO]
        .withHost(host"0.0.0.0")
        .withPort(port"8080")
        .withHttpApp(routes.orNotFound)
        .build
    yield server
