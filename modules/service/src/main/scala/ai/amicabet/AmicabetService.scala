package ai.amicabet

import ai.amicabet.config.AppConfig
import ai.amicabet.repository.BettorRepository
import ai.amicabet.repository.Database
import ai.amicabet.repository.FriendRepository
import ai.amicabet.routes.Route
import ai.amicabet.service.AuthServiceImpl
import ai.amicabet.service.FriendServiceImpl
import ai.amicabet.util.Tokens
import cats.effect.IO
import cats.effect.IOApp
import cats.effect.Resource
import cats.syntax.semigroupk.*
import com.comcast.ip4s.*
import org.http4s.ember.server.EmberServerBuilder
import org.http4s.server.Server
import org.typelevel.log4cats.Logger
import org.typelevel.log4cats.slf4j.Slf4jLogger

/** Runs the API on port 8080. Only KrakenD can reach it. */
object AmicabetService extends IOApp.Simple:

  def run: IO[Unit] =
    for
      config <- AppConfig.load
      tokens <- Tokens.fromPem(config.jwtPrivateKey)
      _      <- server(config, tokens).useForever
    yield ()

  private given Logger[IO] = Slf4jLogger.getLogger[IO]

  private def server(config: AppConfig, tokens: Tokens): Resource[IO, Server] =
    for
      _       <- Resource.eval(Database.migrate(config.database))
      session <- Database.sessionPool(config.database)

      authRoutes   <- Route.makeFor(AuthServiceImpl(BettorRepository.make(session), tokens))
      friendRoutes <- Route.makeFor(FriendServiceImpl(FriendRepository.make(session)))

      routes = authRoutes <+> friendRoutes

      server <- EmberServerBuilder
        .default[IO]
        .withHost(host"0.0.0.0")
        .withPort(port"8080")
        .withHttpApp(routes.orNotFound)
        .build
    yield server
