package ai.amicabet.domain

import amicabet.common.BettorId
import amicabet.service.BetStatus
import amicabet.service.Wager

/** The status, wager and players of a bet, read with a lock on the bet row. */
final case class LockedBet(
    status: BetStatus,
    wager: Wager,
    creatorId: BettorId,
    opponentId: BettorId,
):
  def players: List[BettorId] = List(creatorId, opponentId)
