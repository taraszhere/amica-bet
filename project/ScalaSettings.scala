import sbt.{ThisBuild, *}
import sbt.Keys.*
import scalafix.sbt.ScalafixPlugin
import scalafix.sbt.ScalafixPlugin.autoImport.scalafixSemanticdb

object ScalaSettings extends AutoPlugin {

  override def trigger: PluginTrigger = AllRequirements
  override def requires: Plugins      = ScalafixPlugin

  override val buildSettings: Seq[Setting[?]] = Seq(
    scalaVersion      := "3.7.0",
    semanticdbEnabled := true,
    semanticdbVersion := scalafixSemanticdb.revision,
  )

  override val globalSettings: Seq[Setting[?]] =
    addCommandAlias("fmt", "; scalafmtSbt; scalafmtAll") ++
      addCommandAlias("fix", "scalafixAll")

}
