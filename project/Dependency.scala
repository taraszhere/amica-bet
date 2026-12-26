import sbt.*

object Dependency {

  val catsCore          = "org.typelevel" %% "cats-core"                  % Version.cats
  val catsEffect        = "org.typelevel" %% "cats-effect"                % Version.catsEffect
  val catsEffectKernel  = "org.typelevel" %% "cats-effect-kernel"         % Version.catsEffect
  val catsEffectStd     = "org.typelevel" %% "cats-effect-std"            % Version.catsEffect
  val fs2Io             = "co.fs2"        %% "fs2-io"                     % Version.fs2
  val ip4sCore          = "com.comcast"   %% "ip4s-core"                  % Version.ip4s
  val http4sCore        = "org.http4s"    %% "http4s-core"                % Version.http4s
  val http4sServer      = "org.http4s"    %% "http4s-server"              % Version.http4s
  val http4sClient      = "org.http4s"    %% "http4s-client"              % Version.http4s
  val http4sEmberClient = "org.http4s"    %% "http4s-ember-client"        % Version.http4s
  val http4sEmberServer = "org.http4s"    %% "http4s-ember-server"        % Version.http4s
  val skunk             = "org.tpolecat"  %% "skunk-core"                 % Version.skunk
  val twiddlesCore      = "org.typelevel" %% "twiddles-core"              % Version.twiddles
  val otel4sCoreTrace   = "org.typelevel" %% "otel4s-core-trace"          % Version.otel4s
  val otel4sCoreMetrics = "org.typelevel" %% "otel4s-core-metrics"        % Version.otel4s
  val flywayCore        = "org.flywaydb"   % "flyway-core"                % Version.flyway
  val flywayPostgresql  = "org.flywaydb"   % "flyway-database-postgresql" % Version.flyway
  val postgresql        = "org.postgresql" % "postgresql"                 % Version.postgresql
  val nimbusJoseJwt     = "com.nimbusds"   % "nimbus-jose-jwt"            % Version.nimbusJoseJwt
  val bcrypt            = "at.favre.lib"   % "bcrypt"                     % Version.bcrypt
  val log4catsCore      = "org.typelevel" %% "log4cats-core"              % Version.log4cats
  val log4catsSlf4j     = "org.typelevel" %% "log4cats-slf4j"             % Version.log4cats
  val logbackClassic    = "ch.qos.logback" % "logback-classic"            % Version.logback
  val circeCore         = "io.circe"      %% "circe-core"                 % Version.circe
  val circeConfig       = "io.circe"      %% "circe-config"               % Version.circeConfig
  val weaverCats        = "org.typelevel" %% "weaver-cats"                % Version.weaver

  val testcontainers =
    "com.dimafeng" %% "testcontainers-scala-core" % Version.testcontainers

  val testcontainersPostgresql =
    "com.dimafeng" %% "testcontainers-scala-postgresql" % Version.testcontainers

  object Version {
    val cats           = "2.13.0"
    val catsEffect     = "3.7.1"
    val fs2            = "3.15.0"
    val ip4s           = "3.8.0"
    val http4s         = "0.23.39"
    val skunk          = "1.0.0"
    val twiddles       = "1.0.0"
    val otel4s         = "0.16.0"
    val flyway         = "13.15.0"
    val postgresql     = "42.7.15"
    val nimbusJoseJwt  = "10.11.1"
    val bcrypt         = "0.10.2"
    val log4cats       = "2.8.0"
    val logback        = "1.6.10"
    val weaver         = "0.13.2"
    val circe          = "0.14.6"
    val circeConfig    = "0.10.1"
    val testcontainers = "0.44.1"
  }

}
