package ai.amicabet.resources.util

import cats.effect.IO
import cats.effect.Resource
import com.dimafeng.testcontainers.GenericContainer
import com.dimafeng.testcontainers.PostgreSQLContainer
import org.testcontainers.containers.Network
import org.testcontainers.containers.wait.strategy.Wait

object ServiceContainer:

  def make(
      network: Network,
      postgres: PostgreSQLContainer,
      jwtPrivateKey: String,
      port: Int,
  ): Resource[IO, GenericContainer] =
    Resource.make(
      IO.blocking {
        val container = GenericContainer(
          dockerImage = "amicabet-service:latest",
          exposedPorts = Seq(port),
          env = Map(
            "DB_HOST"         -> "postgres",
            "DB_PORT"         -> "5432",
            "DB_USER"         -> postgres.username,
            "DB_PASSWORD"     -> postgres.password,
            "DB_NAME"         -> postgres.databaseName,
            "JWT_PRIVATE_KEY" -> jwtPrivateKey,
          ),
          // Ready once migrations ran and the server answers
          waitStrategy = Wait.forHttp("/.well-known/jwks.json").forPort(port),
        ).configure(_.setNetwork(network))
        container.start()
        container
      }
    )(container => IO.blocking(container.stop()))
