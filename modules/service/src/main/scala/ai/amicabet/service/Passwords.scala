package ai.amicabet.service

import at.favre.lib.crypto.bcrypt.BCrypt
import at.favre.lib.crypto.bcrypt.LongPasswordStrategies
import cats.effect.IO

/** bcrypt password hashes. */
object Passwords:

  private val cost = 12

  // bcrypt reads at most 72 bytes. Like most bcrypt libraries, use only the first 72.
  private val version      = BCrypt.Version.VERSION_2A
  private val longPassword = LongPasswordStrategies.truncate(version)

  /** Takes about a quarter of a second on purpose, so it runs on the blocking pool. */
  def hash(password: String): IO[String] =
    IO.blocking(BCrypt.`with`(version, longPassword).hashToString(cost, password.toCharArray))

  def matches(password: String, hash: String): IO[Boolean] =
    IO.blocking(BCrypt.verifyer(version, longPassword).verify(password.toCharArray, hash).verified)
