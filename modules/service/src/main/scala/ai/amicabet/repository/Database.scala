package ai.amicabet.repository

import ai.amicabet.config.DatabaseConfig
import cats.effect.IO
import cats.effect.Resource
import org.flywaydb.core.Flyway
import org.typelevel.otel4s.metrics.Meter
import org.typelevel.otel4s.trace.Tracer
import skunk.Session

object Database:

  // No tracing or metrics for now
  given Meter[IO]  = Meter.noop
  given Tracer[IO] = Tracer.noop

  /** Applies the migrations in resources/db/migration that the database does not have yet. */
  def migrate(config: DatabaseConfig): IO[Unit] =
    IO.blocking {
      Flyway
        .configure()
        .dataSource(
          s"jdbc:postgresql://${config.host}:${config.port}/${config.name}",
          config.user,
          config.password,
        )
        .load()
        .migrate()
    }.void

  /** A pool of Skunk sessions. Each `use` of the inner resource borrows one session. */
  def sessionPool(config: DatabaseConfig): Resource[IO, Resource[IO, Session[IO]]] =
    Session
      .Builder[IO]
      .withHost(config.host)
      .withPort(config.port)
      .withUserAndPassword(config.user, config.password)
      .withDatabase(config.name)
      .pooled(10)
