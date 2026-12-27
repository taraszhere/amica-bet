package ai.amicabet.util

import java.util.UUID

/** What login needs to check a password. */
final case class Credentials(bettorId: UUID, passwordHash: String)
