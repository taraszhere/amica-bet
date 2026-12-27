package ai.amicabet

import ai.amicabet.container.PgContainer
import ai.amicabet.container.ServiceContainer
import amicabet.service.AuthService
import amicabet.service.BetService
import amicabet.service.FriendService
import amicabet.service.StatsService
import cats.effect.IO
import cats.effect.Resource
import org.http4s.Uri
import org.http4s.ember.client.EmberClientBuilder
import org.testcontainers.containers.Network
import org.typelevel.otel4s.metrics.Meter
import org.typelevel.otel4s.trace.Tracer
import skunk.Session
import smithy4s.http4s.SimpleRestJsonBuilder
import weaver.GlobalResource
import weaver.GlobalWrite

case class SharedResources(
    authClient: AuthService[IO],
    friendClient: FriendService[IO],
    session: Resource[IO, Session[IO]],
    betClient: BetService[IO],
    statsClient: StatsService[IO],
)

object SharedResources extends GlobalResource:

  given Meter[IO]  = Meter.noop
  given Tracer[IO] = Tracer.noop

  def sharedResources(global: GlobalWrite): Resource[IO, Unit] =
    for
      network <- Resource.fromAutoCloseable(IO(Network.newNetwork()))
      (host, username, password, mappedPort, databaseName) <-
        PgContainer.makeR(network).map: pgContainer =>
          (
            pgContainer.host,
            pgContainer.username,
            pgContainer.password,
            pgContainer.mappedPort(5432),
            pgContainer.databaseName,
          )
      session <- skunkSessionPool(host, username, password, mappedPort, databaseName)
      service <- ServiceContainer.make(network, databaseName, username, password, ServicePort)

      client <- EmberClientBuilder.default[IO].build
      // The port Docker mapped on this machine, not 8080 inside the container
      serviceUri =
        Uri.unsafeFromString(s"http://${service.host}:${service.mappedPort(ServicePort)}")
      authClient   <- SimpleRestJsonBuilder(AuthService).client(client).uri(serviceUri).resource
      friendClient <- SimpleRestJsonBuilder(FriendService).client(client).uri(serviceUri).resource
      betClient    <- SimpleRestJsonBuilder(BetService).client(client).uri(serviceUri).resource
      statsClient  <- SimpleRestJsonBuilder(StatsService).client(client).uri(serviceUri).resource
      _ <- global.putR(
        SharedResources(authClient, friendClient, session, betClient, statsClient)
      )
    yield ()

  private val ServicePort = 8080

  private def skunkSessionPool(
      host: String,
      username: String,
      password: String,
      mappedPort: Int,
      databaseName: String,
  ): Resource[IO, Resource[IO, Session[IO]]] =
    Session
      .Builder[IO]
      .withHost(host)
      .withPort(mappedPort)
      .withUserAndPassword(username, password)
      .withDatabase(databaseName)
      .pooled(4)
