import sbt._

object Dependency {

  object Version {
    val skunk          = "1.0.0"
    val flyway         = "13.15.0"
    val postgresql     = "42.7.15"
    val weaver         = "0.13.2"
    val testcontainers = "2.0.5"
  }

  val skunk            = "org.tpolecat"  %% "skunk-core"                 % Version.skunk
  val flywayCore       = "org.flywaydb"   % "flyway-core"                % Version.flyway
  val flywayPostgresql = "org.flywaydb"   % "flyway-database-postgresql" % Version.flyway
  val postgresql       = "org.postgresql" % "postgresql"                 % Version.postgresql
  val weaverCats       = "org.typelevel" %% "weaver-cats"                % Version.weaver

  val testcontainersPostgresql =
    "org.testcontainers" % "testcontainers-postgresql" % Version.testcontainers

}
