package ai.amicabet

import java.util.UUID

import amicabet.common.*
import amicabet.service.*
import cats.effect.IO

/** Sets up bettors and bets for the bet and stats suites. Each test makes its own bettors. */
object Players:

  private val password = Password("correct horse battery")

  /** A new bettor with a fresh email and 100 tokens. */
  def register(auth: AuthService[IO], name: String): IO[Bettor] =
    auth
      .register(Email(s"${UUID.randomUUID()}@example.com"), DisplayName(name), password)
      .map(_.bettor)

  /** a sends a friend request and b accepts it. */
  def befriend(friends: FriendService[IO], a: Bettor, b: Bettor): IO[Unit] =
    friends.sendFriendRequest(a.id, b.id) *>
      friends.answerFriendRequest(b.id, a.id, Answer.ACCEPT)

  /** Ana and Ben, who are friends. */
  def twoFriends(auth: AuthService[IO], friends: FriendService[IO]): IO[(Bettor, Bettor)] =
    for
      ana <- register(auth, "Ana")
      ben <- register(auth, "Ben")
      _   <- befriend(friends, ana, ben)
    yield (ana, ben)

  /** Ana, Ben and Cleo. Ana is friends with both. Ben and Cleo are not friends. */
  def threeFriends(
      auth: AuthService[IO],
      friends: FriendService[IO],
  ): IO[(Bettor, Bettor, Bettor)] =
    for
      (ana, ben) <- twoFriends(auth, friends)
      cleo       <- register(auth, "Cleo")
      _          <- befriend(friends, ana, cleo)
    yield (ana, ben, cleo)

  def createBet(bets: BetService[IO], creator: Bettor, opponent: Bettor, wager: Int): IO[Bet] =
    bets.createBet(creator.id, opponent.id, Title("Who wins on Sunday?"), Wager(wager)).map(_.bet)

  /** A bet the opponent accepted, so both wagers are held. */
  def activeBet(bets: BetService[IO], creator: Bettor, opponent: Bettor, wager: Int): IO[Bet] =
    for
      bet      <- createBet(bets, creator, opponent, wager)
      accepted <- bets.answerBet(opponent.id, bet.id, Answer.ACCEPT)
    yield accepted.bet

  /** Both players vote for the same winner, so the bet is settled. */
  def settle(bets: BetService[IO], bet: Bet, winner: Bettor): IO[Bet] =
    bets.vote(bet.creator.id, bet.id, winner.id) *>
      bets.vote(bet.opponent.id, bet.id, winner.id).map(_.bet)

  /** Each player votes for themselves, so the bet is void. */
  def disagree(bets: BetService[IO], bet: Bet): IO[Bet] =
    bets.vote(bet.creator.id, bet.id, bet.creator.id) *>
      bets.vote(bet.opponent.id, bet.id, bet.opponent.id).map(_.bet)
