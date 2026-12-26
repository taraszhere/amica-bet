import sbt.*

object Versioning extends AutoPlugin {

  def dockerTag(out: sbtdynver.GitDescribeOutput): String =
    if (out.isCleanAfterTag) out.ref.dropPrefix
    else "latest"

}
