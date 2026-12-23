package amicabet

import cats.effect.IO
import cats.effect.Resource
import org.flywaydb.core.Flyway
import org.testcontainers.postgresql.PostgreSQLContainer
import org.typelevel.otel4s.metrics.Meter
import org.typelevel.otel4s.trace.Tracer
import skunk.Session
import weaver.GlobalResource
import weaver.GlobalWrite

/** Skunk client shared by all integration suites. Each `use` borrows a session from the pool. */
final case class SkunkClient(session: Resource[IO, Session[IO]])

/**
 * Starts one PostgreSQL container for the whole test run, applies the Flyway migrations from
 * modules/service, and shares a Skunk client with every suite through weaver's global resources.
 */
object PersistenceResources extends GlobalResource:

  given Meter[IO]  = Meter.noop
  given Tracer[IO] = Tracer.noop

  def sharedResources(global: GlobalWrite): Resource[IO, Unit] =
    for
      container <- postgresContainer
      _         <- Resource.eval(migrate(container))
      session   <- skunkSessionPool(container)
      _         <- global.putR(SkunkClient(session))
    yield ()

  private val postgresContainer: Resource[IO, PostgreSQLContainer] =
    Resource.make {
      IO.blocking {
        val container = PostgreSQLContainer("postgres:17-alpine")
        container.start()
        container
      }
    }(container => IO.blocking(container.stop()))

  /** Runs the same migration files the service uses (classpath:db/migration). */
  private def migrate(container: PostgreSQLContainer): IO[Unit] =
    IO.blocking {
      Flyway
        .configure()
        .dataSource(container.getJdbcUrl, container.getUsername, container.getPassword)
        .load()
        .migrate()
    }.void

  private def skunkSessionPool(
      container: PostgreSQLContainer
  ): Resource[IO, Resource[IO, Session[IO]]] =
    Session
      .Builder[IO]
      .withHost(container.getHost)
      .withPort(container.getMappedPort(5432))
      .withUserAndPassword(container.getUsername, container.getPassword)
      .withDatabase(container.getDatabaseName)
      .pooled(4)
