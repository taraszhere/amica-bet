package ai.amicabet.container

import cats.effect.IO
import cats.effect.Resource
import com.dimafeng.testcontainers.PostgreSQLContainer
import org.testcontainers.containers.Network
import org.testcontainers.utility.DockerImageName

object PgContainer:

  /** Reachable as `postgres` from the service container on the same network. */
  def makeR(network: Network): Resource[IO, PostgreSQLContainer] =
    Resource.make {
      IO.blocking {
        val container = PostgreSQLContainer(DockerImageName.parse("postgres:17-alpine"))
          .configure { c =>
            c.setNetwork(network)
            c.setNetworkAliases(java.util.List.of("postgres"))
          }
        container.start()
        container
      }
    }(container => IO.blocking(container.stop()))
