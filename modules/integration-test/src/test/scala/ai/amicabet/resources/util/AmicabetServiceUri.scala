package ai.amicabet.resources.util

import org.http4s.Uri

/** Where the running amicabet-service container answers, shared with the suites. */
final case class AmicabetServiceUri(value: Uri)
