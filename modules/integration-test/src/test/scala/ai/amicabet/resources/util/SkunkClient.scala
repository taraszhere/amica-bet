package ai.amicabet.resources.util

import cats.effect.IO
import cats.effect.Resource
import skunk.Session

/** Skunk client shared by all integration suites. Each `use` borrows a session from the pool. */
final case class SkunkClient(session: Resource[IO, Session[IO]])
