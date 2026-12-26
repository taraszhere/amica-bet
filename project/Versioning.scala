import sbt.*

object Versioning extends AutoPlugin {

  def dockerTag(out: sbtdynver.GitDescribeOutput): String = out.ref.value

}
