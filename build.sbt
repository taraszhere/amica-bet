ThisBuild / scalaVersion      := "3.7.0"
ThisBuild / semanticdbEnabled := true
ThisBuild / semanticdbVersion := scalafixSemanticdb.revision

lazy val root = (project in file("."))
  .aggregate(service, integrationTest)
  .settings(
    name := "amica-bet",
    // `sbt test` runs only unit tests; integration tests run with `sbt integration-test/test`
    Test / test / aggregate := false,
  )

lazy val service = (project in file("modules/service"))
  .settings(
    name := "amicabet-service",
    libraryDependencies ++= Seq(
      Dependency.skunk,
      Dependency.flywayCore,
      Dependency.flywayPostgresql,
      Dependency.postgresql,
    ),
  )

lazy val integrationTest = Project("integration-test", file("integration-test"))
  .dependsOn(service)
  .settings(
    libraryDependencies ++= Seq(
      Dependency.weaverCats               % Test,
      Dependency.testcontainersPostgresql % Test,
    )
  )
