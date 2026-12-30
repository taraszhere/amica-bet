package ai.amicabet.repository

import amicabet.common.*
import amicabet.service.*
import skunk.*
import skunk.codec.all.*
import smithy4s.time.Timestamp

/** Skunk codecs for the Smithy types, shared by the repositories. */
object Codecs:

  val bettorId: Codec[BettorId]       = uuid.imap(BettorId(_))(_.value)
  val betId: Codec[BetId]             = uuid.imap(BetId(_))(_.value)
  val email: Codec[Email]             = text.imap(Email(_))(_.value)
  val displayName: Codec[DisplayName] = text.imap(DisplayName(_))(_.value)
  val title: Codec[Title]             = text.imap(Title(_))(_.value)
  val description: Codec[Description] = text.imap(Description(_))(_.value)
  val wager: Codec[Wager]             = int4.imap(Wager(_))(_.value)

  val dateTime: Codec[DateTime] =
    timestamptz.imap(t => DateTime(Timestamp.fromOffsetDateTime(t)))(_.value.toOffsetDateTime)

  val friendshipStatus: Codec[FriendshipStatus] =
    text.eimap(s => FriendshipStatus.fromString(s).toRight(s"$s is not a valid friendship status"))(
      _.stringValue
    )

  val betStatus: Codec[BetStatus] =
    text.eimap(s => BetStatus.fromString(s).toRight(s"$s is not a valid bet status"))(
      _.stringValue
    )

  val tokenReason: Codec[TokenReason] =
    text.eimap(s => TokenReason.fromString(s).toRight(s"$s is not a valid token reason"))(
      _.stringValue
    )

  val bettor: Decoder[Bettor] =
    (bettorId ~ displayName).map { case id ~ name => Bettor(id, name) }
