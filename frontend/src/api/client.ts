// The real API, through the KrakenD gateway. Uses openapi-fetch with the types
// generated from the Smithy models, so paths, bodies and responses are checked.

import createClient from "openapi-fetch";
import type { paths as AuthPaths } from "./generated/AuthService";
import type { paths as BetPaths } from "./generated/BetService";
import type { paths as FriendPaths } from "./generated/FriendService";
import type { paths as StatsPaths } from "./generated/StatsService";
import { ApiError, type AmicaApi, type ApiErrorName, type BettorId } from "./types";

// The JWT lives in the httpOnly cookie amicabet_token, so every call sends credentials.
// With no VITE_API_URL, calls go to the page's own origin: in dev, Vite passes them on to the gateway.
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
  // KrakenD answers 401 itself, with no X-Error-Type, when the cookie is missing or expired.
  const fallback = response.status === 401 ? "Unauthorized" : "UnknownError";
  const name = (response.headers.get("X-Error-Type") ?? fallback) as ApiErrorName;
  const message = (error as { message?: string } | undefined)?.message ?? "Something went wrong. Try again.";
  throw new ApiError(name, message);
}

export function createApi(): AmicaApi {
  let me: BettorId = "";

  /** Like unwrap, but a 401 means the session ended: forget who is signed in and go back to log in. */
  function signedIn<T>(result: Result<T>): T {
    if (result.response.status === 401) {
      me = "";
      location.hash = "#login";
    }
    return unwrap(result);
  }

  return {
    me: () => me,

    async register(email, displayName, password) {
      return unwrap(await auth.POST("/auth/register", { body: { email, displayName, password } })).bettor;
    },
    async login(email, password) {
      unwrap(await auth.POST("/auth/login", { body: { email, password } }));
      me = ""; // known again after the next getMyBalance()
    },
    async logout() {
      unwrap(await auth.POST("/auth/logout"));
      me = "";
    },

    async getMyBalance() {
      const result = signedIn(await stats.GET("/me/balance"));
      me = result.bettorId;
      return result.balance;
    },
    async listMyTransactions() {
      return signedIn(await stats.GET("/me/transactions")).transactions;
    },
    async getMyStats() {
      return signedIn(await stats.GET("/me/stats")).stats;
    },
    async getBettorStats(bettorId) {
      return signedIn(await stats.GET("/bettors/{bettorId}/stats", { params: { path: { bettorId } } })).stats;
    },

    async searchBettor(email) {
      return signedIn(await friends.GET("/bettors", { params: { query: { email } } })).bettor;
    },
    async sendFriendRequest(receiverId) {
      signedIn(await friends.POST("/friend-requests", { body: { receiverId } }));
    },
    async listFriendRequests() {
      return signedIn(await friends.GET("/friend-requests")).senders;
    },
    async answerFriendRequest(senderId, answer) {
      signedIn(await friends.PUT("/friend-requests/{senderId}", { params: { path: { senderId } }, body: { answer } }));
    },
    async listFriends() {
      return signedIn(await friends.GET("/friends")).friends;
    },

    async listMyBets() {
      return signedIn(await bets.GET("/bets")).bets;
    },
    async getBet(betId) {
      return signedIn(await bets.GET("/bets/{betId}", { params: { path: { betId } } })).bet;
    },
    async createBet(input) {
      return signedIn(await bets.POST("/bets", { body: input })).bet;
    },
    async answerBet(betId, answer) {
      return signedIn(await bets.PUT("/bets/{betId}/answer", { params: { path: { betId } }, body: { answer } })).bet;
    },
    async cancelBet(betId) {
      return signedIn(await bets.PUT("/bets/{betId}/cancel", { params: { path: { betId } } })).bet;
    },
    async vote(betId, winnerId) {
      return signedIn(await bets.POST("/bets/{betId}/votes", { params: { path: { betId } }, body: { winnerId } })).bet;
    },
  };
}
