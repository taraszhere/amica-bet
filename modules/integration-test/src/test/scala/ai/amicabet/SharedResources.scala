package ai.amicabet

import ai.amicabet.container.PgContainer
import ai.amicabet.container.ServiceContainer
import amicabet.service.AuthService
import cats.effect.IO
import cats.effect.Resource
import org.flywaydb.core.Flyway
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
    session: Resource[IO, Session[IO]],
)

/**
 * Starts one PostgreSQL container for the whole test run, applies the Flyway migrations from
 * modules/service, and runs the amicabet-service:latest image against that same database.
 * Shares a Skunk client, an HTTP client and the service address with every suite through weaver's
 * global resources.
 */
object SharedResources extends GlobalResource:

  given Meter[IO]  = Meter.noop
  given Tracer[IO] = Tracer.noop

  def sharedResources(global: GlobalWrite): Resource[IO, Unit] =
    for
      network <- Resource.fromAutoCloseable(IO(Network.newNetwork()))
      (jbcUrl, host, username, password, mappedPort, databaseName) <-
        PgContainer.makeR(network).map: pgContainer =>
          (
            pgContainer.jdbcUrl,
            pgContainer.host,
            pgContainer.username,
            pgContainer.password,
            pgContainer.mappedPort(5432),
            pgContainer.databaseName,
          )
      _       <- Resource.eval(migrate(jbcUrl, username, password))
      session <- skunkSessionPool(host, username, password, mappedPort, databaseName)
      service <- ServiceContainer.make(network, databaseName, username, password, ServicePort)

      client <- EmberClientBuilder.default[IO].build
      authClient <-
        SimpleRestJsonBuilder(AuthService)
          .client(client)
          // The port Docker mapped on this machine, not 8080 inside the container
          .uri(Uri.unsafeFromString(s"http://${service.host}:${service.mappedPort(ServicePort)}"))
          .resource
      _ <- global.putR(
        SharedResources(authClient, session)
      )
    yield ()

  private val ServicePort = 8080

  /** Runs the same migration files the service uses (classpath:db/migration). */
  private def migrate(jdbcUrl: String, username: String, password: String): IO[Unit] =
    IO.blocking {
      Flyway
        .configure()
        .dataSource(jdbcUrl, username, password)
        .load()
        .migrate()
    }.void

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
