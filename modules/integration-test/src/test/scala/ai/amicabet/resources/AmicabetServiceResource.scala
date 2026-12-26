package ai.amicabet.resources

import java.security.KeyPairGenerator
import java.util.Base64

import ai.amicabet.resources.util.*
import cats.effect.IO
import cats.effect.Resource
import com.dimafeng.testcontainers.PostgreSQLContainer
import org.http4s.Uri
import org.testcontainers.containers.Network
import org.testcontainers.utility.DockerImageName
import weaver.GlobalResource
import weaver.GlobalWrite

/**
 * Runs the amicabet-service:latest image that `sbt integration-test/test` builds, with its own
 * PostgreSQL container on a private network. The service runs its Flyway migrations on startup.
 */
object AmicabetServiceResource extends GlobalResource:

  private val ServicePort = 8080

  def sharedResources(global: GlobalWrite): Resource[IO, Unit] =
    for
      network <- Resource.fromAutoCloseable(IO(Network.newNetwork()))

      postgres <- Resource
        .make(
          IO.blocking {
            val container = PostgreSQLContainer(DockerImageName.parse("postgres:17-alpine"))
              .configure { c =>
                c.setNetwork(network)
                c.setNetworkAliases(java.util.List.of("postgres"))
              }
            container.start()
            container
          }
        )(container => IO.blocking(container.stop()))

      key <- Resource.eval(privateKeyPem)

      service <- ServiceContainer.make(network, postgres, key, ServicePort)

      _ <- global.putR(
        AmicabetServiceUri(
          Uri.unsafeFromString(s"http://${service.host}:${service.mappedPort(ServicePort)}")
        )
      )
    yield ()

  /** A fresh RSA key in PKCS#8 PEM format, as the service expects in JWT_PRIVATE_KEY. */
  private val privateKeyPem: IO[String] =
    IO.blocking {
      val generator = KeyPairGenerator.getInstance("RSA")
      generator.initialize(2048)
      val der = Base64.getEncoder.encodeToString(generator.generateKeyPair().getPrivate.getEncoded)
      s"-----BEGIN PRIVATE KEY-----\n$der\n-----END PRIVATE KEY-----"
    }
