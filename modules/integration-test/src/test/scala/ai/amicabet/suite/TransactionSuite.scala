package ai.amicabet.suite

import ai.amicabet.Players.*
import ai.amicabet.SharedResources
import amicabet.common.*
import amicabet.service.*
import cats.effect.IO
import cats.effect.Resource
import weaver.GlobalRead
import weaver.IOSuite

/** GET /me/transactions, through the amicabet-service container and its real database. */
class TransactionSuite(global: GlobalRead) extends IOSuite:

  override type Res = SharedResources

  def sharedResource: Resource[IO, SharedResources] =
    global.getOrFailR[SharedResources]()

  /** What a test checks of one row: amount, reason, balance after, and the bet's status if any. */
  private def summary(t: TokenTransaction) =
    (t.amount, t.reason, t.balanceAfter, t.bet.map(_.status))

  test("a new bettor has one row: the 100 start tokens, with no bet") {
    case SharedResources(auth, _, _, _, stats) =>
      for
        ana  <- register(auth, "Ana")
        rows <- stats.listMyTransactions(ana.id).map(_.transactions)
      yield expect(rows.map(summary) == List((100, TokenReason.START, 100, None)))
  }

  test("every balance change is a row, newest first, with a running balance") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben) <- twoFriends(auth, friends)
        // Ana wins 10 from Ben
        won <- activeBet(bets, ana, ben, 10).flatMap(settle(bets, _, ana))
        // Ben rejects Ana's 30
        rejected <- createBet(bets, ana, ben, 30)
        _        <- bets.answerBet(ben.id, rejected.id, Answer.REJECT)
        // Ana cancels her 5
        cancelled <- createBet(bets, ana, ben, 5)
        _         <- bets.cancelBet(ana.id, cancelled.id)
        // Ben challenges Ana for 20, and their votes disagree
        void    <- activeBet(bets, ben, ana, 20).flatMap(disagree(bets, _))
        rows    <- stats.listMyTransactions(ana.id).map(_.transactions)
        balance <- stats.getMyBalance(ana.id).map(_.balance)
      yield expect.all(
        rows.map(summary) == List(
          (20, TokenReason.REFUND, 110, Some(BetStatus.VOID)),
          (-20, TokenReason.WAGER, 90, Some(BetStatus.VOID)),
          (5, TokenReason.REFUND, 110, Some(BetStatus.CANCELLED)),
          (-5, TokenReason.WAGER, 105, Some(BetStatus.CANCELLED)),
          (30, TokenReason.REFUND, 110, Some(BetStatus.REJECTED)),
          (-30, TokenReason.WAGER, 80, Some(BetStatus.REJECTED)),
          (20, TokenReason.WIN, 110, Some(BetStatus.SETTLED)),
          (-10, TokenReason.WAGER, 90, Some(BetStatus.SETTLED)),
          (100, TokenReason.START, 100, None),
        ),
        rows.head.balanceAfter == balance,
        rows.flatMap(_.bet).forall(_.friend == ben),
        rows.flatMap(_.bet).forall(_.title == Title("Who wins on Sunday?")),
        rows.flatMap(_.bet).map(_.id).distinct == List(void.id, cancelled.id, rejected.id, won.id),
        rows.map(_.id) == rows.map(_.id).sorted.reverse,
      )
  }

  test("each bettor sees only their own rows, with the other player as the friend") {
    case SharedResources(auth, friends, _, bets, stats) =>
      for
        (ana, ben, cleo) <- threeFriends(auth, friends)
        bet              <- activeBet(bets, ana, ben, 15).flatMap(settle(bets, _, ben))
        anas             <- stats.listMyTransactions(ana.id).map(_.transactions)
        bens             <- stats.listMyTransactions(ben.id).map(_.transactions)
        cleos            <- stats.listMyTransactions(cleo.id).map(_.transactions)
      yield expect.all(
        anas.map(summary) == List(
          (-15, TokenReason.WAGER, 85, Some(BetStatus.SETTLED)),
          (100, TokenReason.START, 100, None),
        ),
        bens.map(summary) == List(
          (30, TokenReason.WIN, 115, Some(BetStatus.SETTLED)),
          (-15, TokenReason.WAGER, 85, Some(BetStatus.SETTLED)),
          (100, TokenReason.START, 100, None),
        ),
        anas.flatMap(_.bet).map(_.friend) == List(ben),
        bens.flatMap(_.bet).map(_.friend) == List(ana, ana),
        bens.flatMap(_.bet).forall(_.id == bet.id),
        anas.map(_.id).intersect(bens.map(_.id)).isEmpty,
        // Cleo is friends with Ana, but sees nothing of Ana's bet with Ben
        cleos.map(summary) == List((100, TokenReason.START, 100, None)),
      )
  }
