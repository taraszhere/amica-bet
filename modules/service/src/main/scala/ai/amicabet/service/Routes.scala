package ai.amicabet.service

import ai.amicabet.common.UnknownError
import ai.amicabet.service.AuthService
import cats.effect.IO
import cats.effect.Resource
import org.http4s.HttpRoutes
import org.typelevel.log4cats.slf4j.Slf4jLogger
import smithy4s.Smithy4sThrowable
import smithy4s.http.HttpContractError
import smithy4s.http4s.SimpleRestJsonBuilder

/**
 * The HTTP routes of the API. Only AuthService for now: the other services come in later PRs,
 * and until then their paths get a 404.
 */
object Routes:

  private val logger = Slf4jLogger.getLogger[IO]

  def make(auth: AuthService[IO]): Resource[IO, HttpRoutes[IO]] =
    SimpleRestJsonBuilder
      .routes(auth)
      .flatMapErrors { case error if isUnexpected(error) => toUnknownError(error) }
      .resource

  /** Errors from the Smithy model and bad requests keep their own status code. */
  private def isUnexpected(error: Throwable): Boolean =
    error match
      case _: Smithy4sThrowable | _: HttpContractError => false
      case _                                           => true

  private def toUnknownError(error: Throwable): IO[Throwable] =
    logger.error(error)("Unexpected error").as(UnknownError("Something went wrong"))
