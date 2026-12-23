ThisBuild / scalaVersion      := "3.7.0"
ThisBuild / semanticdbEnabled := true
ThisBuild / semanticdbVersion := scalafixSemanticdb.revision

lazy val root = (project in file("."))
  .aggregate(smithy, domain, service, integrationTest)
  .settings(
    name := "amica-bet",
    // `sbt test` runs only unit tests; integration tests run with `sbt integration-test/test`
    Test / test / aggregate := false,
  )

// Smithy files are in smithy/src/main/smithy. Smithy4s generates the Scala code from them.
lazy val smithy = (project in file("smithy"))
  .enablePlugins(Smithy4sCodegenPlugin)
  .settings(
    name := "amicabet-smithy",
    // The same version as the codegen plugin in project/plugins.sbt
    libraryDependencies += "com.disneystreaming.smithy4s" %% "smithy4s-core" % smithy4sVersion.value,
  )

lazy val domain = (project in file("modules/domain"))
  .settings(
    name := "amicabet-domain"
  )

lazy val service = (project in file("modules/service"))
  .dependsOn(smithy, domain)
  .settings(
    name := "amicabet-service"
  )

lazy val integrationTest = Project("integration-test", file("integration-test"))
  .dependsOn(service)
  .settings(
    libraryDependencies ++= Seq(
      Dependency.skunk                    % Test,
      Dependency.flywayCore               % Test,
      Dependency.flywayPostgresql         % Test,
      Dependency.postgresql               % Test,
      Dependency.weaverCats               % Test,
      Dependency.testcontainersPostgresql % Test,
    )
  )
