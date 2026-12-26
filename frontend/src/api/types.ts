// Shapes from the Smithy models (smithy/src/main/smithy/amicabet).
// Phase 5 replaces this file with types generated from the OpenAPI files.

export type BettorId = string;
export type BetId = string;
export type BetStatus = "pending" | "rejected" | "active" | "settled" | "void";
export type Answer = "accept" | "reject";

export interface Bettor {
  id: BettorId;
  displayName: string;
}

export interface Bet {
  id: BetId;
  title: string;
  description?: string;
  wager: number;
  status: BetStatus;
  creator: Bettor;
  opponent: Bettor;
  /** The caller's vote, if they voted. */
  myVote?: BettorId;
  /** Set when the bet is settled. */
  winnerId?: BettorId;
  createdAt: string;
  resolvedAt?: string;
}

export interface CreateBetInput {
  opponentId: BettorId;
  title: string;
  description?: string;
  wager: number;
}

/** Errors the API can return, by their Smithy name. */
export type ApiErrorName =
  | "NotFound"
  | "NotFriends"
  | "InsufficientBalance"
  | "BetNotPending"
  | "BetNotActive"
  | "AlreadyVoted"
  | "UnknownError";

export class ApiError extends Error {
  constructor(public readonly name: ApiErrorName, message: string) {
    super(message);
  }
}

export interface AmicaApi {
  me(): BettorId;
  getMyBalance(): Promise<number>;
  listFriends(): Promise<Bettor[]>;
  listMyBets(): Promise<Bet[]>;
  createBet(input: CreateBetInput): Promise<Bet>;
  answerBet(betId: BetId, answer: Answer): Promise<Bet>;
  vote(betId: BetId, winnerId: BettorId): Promise<Bet>;
}
