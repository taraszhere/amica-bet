package ai.amicabet.container

import java.security.KeyPairGenerator
import java.util.Base64

import cats.effect.IO
import cats.effect.Resource
import com.dimafeng.testcontainers.GenericContainer
import org.testcontainers.containers.Network
import org.testcontainers.containers.wait.strategy.Wait

object ServiceContainer:

  def make(
      network: Network,
      databaseName: String,
      username: String,
      password: String,
      port: Int,
  ): Resource[IO, GenericContainer] =
    Resource.make(
      IO.blocking {
        val jwtPrivateKey = privateKeyPem()
        val container = GenericContainer(
          dockerImage = "amicabet-service:latest",
          exposedPorts = Seq(port),
          env = Map(
            "DB_HOST"         -> "postgres",
            "DB_PORT"         -> "5432",
            "DB_USER"         -> username,
            "DB_PASSWORD"     -> password,
            "DB_NAME"         -> databaseName,
            "JWT_PRIVATE_KEY" -> jwtPrivateKey,
          ),
          // Ready once migrations ran and the server answers
          waitStrategy = Wait.forHttp("/.well-known/jwks.json").forPort(port),
        ).configure(_.setNetwork(network))
        container.start()
        container
      }
    )(container => IO.blocking(container.stop()))

  /** A fresh RSA key in PKCS#8 PEM format, as the service expects in JWT_PRIVATE_KEY. */
  private def privateKeyPem(): String =
    val generator = KeyPairGenerator.getInstance("RSA")
    generator.initialize(2048)
    val der = Base64.getEncoder.encodeToString(generator.generateKeyPair().getPrivate.getEncoded)
    s"-----BEGIN PRIVATE KEY-----\n$der\n-----END PRIVATE KEY-----"
