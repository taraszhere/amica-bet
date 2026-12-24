import sbt.*

object ModuleSyntax extends AutoPlugin {

  override def trigger: PluginTrigger = AllRequirements

  object autoImport {

    def module(name: String): Project = Project(id = name, base = file(s"modules/$name"))
  }

}
