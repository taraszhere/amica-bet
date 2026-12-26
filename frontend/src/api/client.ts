// The real API, through the KrakenD gateway. Uses openapi-fetch with the types
// generated from the Smithy models, so paths, bodies and responses are checked.

import createClient from "openapi-fetch";
import type { paths as AuthPaths } from "./generated/AuthService";
import type { paths as BetPaths } from "./generated/BetService";
import type { paths as FriendPaths } from "./generated/FriendService";
import type { paths as StatsPaths } from "./generated/StatsService";
import { ApiError, type AmicaApi, type ApiErrorName, type BettorId } from "./types";

// The JWT lives in the httpOnly cookie amicabet_token, so every call sends credentials.
const options = { baseUrl: import.meta.env.VITE_API_URL ?? "", credentials: "include" as const };
const auth = createClient<AuthPaths>(options);
const bets = createClient<BetPaths>(options);
const friends = createClient<FriendPaths>(options);
const stats = createClient<StatsPaths>(options);

interface Result<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Returns the data, or throws an ApiError named after the Smithy error (smithy4s sends it in X-Error-Type). */
function unwrap<T>({ data, error, response }: Result<T>): T {
  if (response.ok) return data as T;
  const name = (response.headers.get("X-Error-Type") ?? "UnknownError") as ApiErrorName;
  const message = (error as { message?: string } | undefined)?.message ?? "Something went wrong. Try again.";
  throw new ApiError(name, message);
}

export function createApi(): AmicaApi {
  let me: BettorId = "";

  return {
    me: () => me,

    async register(email, displayName, password) {
      return unwrap(await auth.POST("/auth/register", { body: { email, displayName, password } })).bettor;
    },
    async login(email, password) {
      unwrap(await auth.POST("/auth/login", { body: { email, password } }));
    },
    async logout() {
      unwrap(await auth.POST("/auth/logout"));
    },

    async getMyBalance() {
      const result = unwrap(await stats.GET("/me/balance"));
      me = result.bettorId;
      return result.balance;
    },
    async getMyStats() {
      return unwrap(await stats.GET("/me/stats")).stats;
    },
    async getBettorStats(bettorId) {
      return unwrap(await stats.GET("/bettors/{bettorId}/stats", { params: { path: { bettorId } } })).stats;
    },

    async searchBettor(email) {
      return unwrap(await friends.GET("/bettors", { params: { query: { email } } })).bettor;
    },
    async sendFriendRequest(receiverId) {
      unwrap(await friends.POST("/friend-requests", { body: { receiverId } }));
    },
    async listFriendRequests() {
      return unwrap(await friends.GET("/friend-requests")).senders;
    },
    async answerFriendRequest(senderId, answer) {
      unwrap(await friends.PUT("/friend-requests/{senderId}", { params: { path: { senderId } }, body: { answer } }));
    },
    async listFriends() {
      return unwrap(await friends.GET("/friends")).friends;
    },

    async listMyBets() {
      return unwrap(await bets.GET("/bets")).bets;
    },
    async getBet(betId) {
      return unwrap(await bets.GET("/bets/{betId}", { params: { path: { betId } } })).bet;
    },
    async createBet(input) {
      return unwrap(await bets.POST("/bets", { body: input })).bet;
    },
    async answerBet(betId, answer) {
      return unwrap(await bets.PUT("/bets/{betId}/answer", { params: { path: { betId } }, body: { answer } })).bet;
    },
    async vote(betId, winnerId) {
      return unwrap(await bets.POST("/bets/{betId}/votes", { params: { path: { betId } }, body: { winnerId } })).bet;
    },
  };
}
