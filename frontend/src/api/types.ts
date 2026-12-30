// The shapes the screens use. They all come from the types generated from the
// Smithy models (src/api/generated), so a model change shows up as a type error.

import type { components as BetApi } from "./generated/BetService";
import type { components as StatsApi } from "./generated/StatsService";

export type BettorId = string;
export type BetId = string;
export type Bettor = BetApi["schemas"]["Bettor"];
export type Bet = BetApi["schemas"]["Bet"];
export type BetStatus = BetApi["schemas"]["BetStatus"];
export type Answer = BetApi["schemas"]["Answer"];
export type CreateBetInput = BetApi["schemas"]["CreateBetRequestContent"];
export type BettorStats = StatsApi["schemas"]["BettorStats"];
export type MyStats = StatsApi["schemas"]["MyStats"];
export type TokenTransaction = StatsApi["schemas"]["TokenTransaction"];
export type TokenReason = StatsApi["schemas"]["TokenReason"];

/** Errors the API can return, by their Smithy name. */
export type ApiErrorName =
  | "NotFound"
  | "NotFriends"
  | "InsufficientBalance"
  | "BetNotPending"
  | "BetNotActive"
  | "AlreadyVoted"
  | "EmailTaken"
  | "Unauthorized"
  | "UnknownError";

export class ApiError extends Error {
  constructor(public readonly name: ApiErrorName, message: string) {
    super(message);
  }
}

/** Everything the screens can ask the backend. One method per Smithy operation they use. */
export interface AmicaApi {
  /** The signed-in bettor's id, known after getMyBalance() resolves. */
  me(): BettorId;

  // AuthService
  register(email: string, displayName: string, password: string): Promise<Bettor>;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;

  // StatsService
  getMyBalance(): Promise<number>;
  listMyTransactions(): Promise<TokenTransaction[]>;
  getMyStats(): Promise<MyStats>;
  getBettorStats(bettorId: BettorId): Promise<BettorStats>;

  // FriendService
  searchBettor(email: string): Promise<Bettor>;
  sendFriendRequest(receiverId: BettorId): Promise<void>;
  listFriendRequests(): Promise<Bettor[]>;
  answerFriendRequest(senderId: BettorId, answer: Answer): Promise<void>;
  listFriends(): Promise<Bettor[]>;

  // BetService
  listMyBets(): Promise<Bet[]>;
  getBet(betId: BetId): Promise<Bet>;
  createBet(input: CreateBetInput): Promise<Bet>;
  answerBet(betId: BetId, answer: Answer): Promise<Bet>;
  cancelBet(betId: BetId): Promise<Bet>;
  vote(betId: BetId, winnerId: BettorId): Promise<Bet>;
}
