/**
 * ************************
 *    AmicaBet Service    *
 * ************************
 */

lazy val root = (project in file("."))
  .aggregate(smithy, domain, service, integrationTest)
  .settings(
    name := "amica-bet",
    // `sbt test` runs only unit tests; integration tests run with `sbt integration-test/test`
    Test / test / aggregate := false,
    Test / test             := Def.sequential(domain / Test / test, service / Test / test).value,
  )

// Smithy files are in smithy/src/main/smithy. Smithy4s generates the Scala code from them.
lazy val smithy = (project in file("smithy"))
  .enablePlugins(Smithy4sCodegenPlugin)
  .settings(
    name := "amicabet-smithy",
    // The same version as the codegen plugin in project/plugins.sbt
    libraryDependencies += "com.disneystreaming.smithy4s" %% "smithy4s-core" % smithy4sVersion.value,
  )

lazy val domain = module("domain")
  .dependsOn(smithy)
  .settings(
    name := "amicabet-domain",
    libraryDependencies ++= Seq(
      // The same version as the codegen plugin in project/plugins.sbt
      "com.disneystreaming.smithy4s" %% "smithy4s-core" % smithy4sVersion.value,
      Dependency.weaverCats           % Test,
    ),
  )

lazy val service = module("service")
  .dependsOn(smithy, domain)
  .enablePlugins(JavaAppPackaging, DockerPlugin)
  .settings(
    name                := "amicabet-service",
    Compile / mainClass := Some("ai.amicabet.AmicabetService"),
    dockerBaseImage     := "eclipse-temurin:21-jre",
    dockerExposedPorts  := Seq(8080),
    Docker / version    := version.value.replace('+', '-'),
    dockerAliases ++= dynverGitDescribeOutput.value.toSeq.map { out =>
      dockerAlias.value.withTag(Some(out.commitSuffix.sha))
    },
    dockerUpdateLatest := true,
    libraryDependencies ++= Seq(
      // The same version as the codegen plugin in project/plugins.sbt
      "com.disneystreaming.smithy4s" %% "smithy4s-core"   % smithy4sVersion.value,
      "com.disneystreaming.smithy4s" %% "smithy4s-http4s" % smithy4sVersion.value,
      Dependency.catsCore,
      Dependency.catsEffect,
      Dependency.catsEffectKernel,
      Dependency.catsEffectStd,
      Dependency.fs2Io,
      Dependency.ip4sCore,
      Dependency.http4sCore,
      Dependency.http4sServer,
      Dependency.http4sEmberServer,
      Dependency.skunk,
      Dependency.twiddlesCore,
      Dependency.otel4sCoreTrace,
      Dependency.otel4sCoreMetrics,
      Dependency.flywayCore,
      Dependency.nimbusJoseJwt,
      Dependency.bcrypt,
      Dependency.log4catsCore,
      Dependency.log4catsSlf4j,
      Dependency.circeCore,
      Dependency.circeConfig,
      // Loaded at runtime only: Flyway's PostgreSQL support, the JDBC driver and the log output
      Dependency.flywayPostgresql % Runtime,
      Dependency.postgresql       % Runtime,
      Dependency.logbackClassic   % Runtime,
    ),
  )

lazy val integrationTest = module("integration-test")
  .dependsOn(service)
  .settings(
    Test / test := (Test / test).dependsOn(service / Docker / publishLocal).value,
    libraryDependencies ++= Seq(
      Dependency.skunk,
      Dependency.flywayCore,
      Dependency.http4sClient,
      Dependency.http4sEmberClient,
      Dependency.nimbusJoseJwt,
      Dependency.weaverCats,
      Dependency.testcontainers,
      Dependency.testcontainersPostgresql,
    ).map(_ % Test),
  )
