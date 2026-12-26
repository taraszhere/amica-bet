package ai.amicabet.util

import java.security.KeyFactory
import java.security.interfaces.RSAPrivateCrtKey
import java.security.interfaces.RSAPublicKey
import java.security.spec.PKCS8EncodedKeySpec
import java.security.spec.RSAPublicKeySpec
import java.time.Duration
import java.util.Base64
import java.util.Date
import java.util.UUID

import amicabet.service.Jwk
import cats.effect.IO
import com.nimbusds.jose.JWSAlgorithm
import com.nimbusds.jose.JWSHeader
import com.nimbusds.jose.crypto.RSASSASigner
import com.nimbusds.jose.jwk.RSAKey
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator
import com.nimbusds.jwt.JWTClaimsSet
import com.nimbusds.jwt.SignedJWT

/** Signs the login JWT with RS256 and shows the public key as a JWK for KrakenD. */
final class Tokens(key: RSAKey):

  /** A JWT with the bettor id in `sub`, valid for one hour. */
  def issue(bettorId: UUID): IO[String] =
    IO.realTimeInstant.map { now =>
      val header = JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID).build()
      val claims = JWTClaimsSet
        .Builder()
        .subject(bettorId.toString)
        .issueTime(Date.from(now))
        .expirationTime(Date.from(now.plus(Tokens.lifetime)))
        .build()
      val jwt = SignedJWT(header, claims)
      jwt.sign(RSASSASigner(key))
      jwt.serialize()
    }

  /** Only the public part of the key. */
  val jwk: Jwk = Jwk(
    kty = "RSA",
    kid = key.getKeyID,
    use = "sig",
    alg = "RS256",
    n = key.getModulus.toString,
    e = key.getPublicExponent.toString,
  )

object Tokens:

  val lifetime: Duration = Duration.ofHours(1)

  /**
   * Reads an RSA private key in PKCS#8 PEM format, the format of
   * `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048`.
   */
  def fromPem(pem: String): IO[Tokens] =
    IO {
      val base64 = pem
        .replace("-----BEGIN PRIVATE KEY-----", "")
        .replace("-----END PRIVATE KEY-----", "")
        .filterNot(_.isWhitespace)
      val keyFactory = KeyFactory.getInstance("RSA")
      val privateKey = keyFactory
        .generatePrivate(PKCS8EncodedKeySpec(Base64.getDecoder.decode(base64)))
        .asInstanceOf[RSAPrivateCrtKey]
      val publicKey = keyFactory
        .generatePublic(RSAPublicKeySpec(privateKey.getModulus, privateKey.getPublicExponent))
        .asInstanceOf[RSAPublicKey]
      Tokens(RSAKey.Builder(publicKey).privateKey(privateKey).keyIDFromThumbprint().build())
    }

  /** A new random key. Tokens signed with it stop working when the process stops. */
  def generate: IO[Tokens] =
    IO.blocking(Tokens(RSAKeyGenerator(2048).keyIDFromThumbprint(true).generate()))
