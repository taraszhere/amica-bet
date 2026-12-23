ThisBuild / scalaVersion      := "3.7.0"
ThisBuild / semanticdbEnabled := true
ThisBuild / semanticdbVersion := scalafixSemanticdb.revision

lazy val root = (project in file("."))
  .aggregate(server, integrationTest)
  .settings(
    name := "amica-bet",
    // `sbt test` runs only unit tests; integration tests run with `sbt integration-test/test`
    Test / test / aggregate := false,
  )

lazy val server = (project in file("modules/server"))
  .settings(
    libraryDependencies ++= Seq(
      "org.tpolecat"  %% "skunk-core"                 % "1.0.0",
      "org.flywaydb"   % "flyway-core"                % "13.15.0",
      "org.flywaydb"   % "flyway-database-postgresql" % "13.15.0",
      "org.postgresql" % "postgresql"                 % "42.7.15",
    )
  )

lazy val integrationTest = Project("integration-test", file("integration-test"))
  .dependsOn(server)
  .settings(
    libraryDependencies ++= Seq(
      "org.typelevel"     %% "weaver-cats"               % "0.13.2" % Test,
      "org.testcontainers" % "testcontainers-postgresql" % "2.0.5"  % Test,
    )
  )
