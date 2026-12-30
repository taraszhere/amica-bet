// A stand-in for the real API while the backend services are being built.
// It follows the Smithy rules: pending -> active or rejected; both vote;
// same winner = settled, different winner = void with wagers back.
// The demo bar picks a state: loading, empty, error or long.

import { ApiError, type AmicaApi, type Bet, type Bettor, type BettorStats, type CreateBetInput, type MyStats, type TokenReason, type TokenTransaction } from "../api/types";

export type DemoState = "normal" | "loading" | "empty" | "error" | "long";

export const demoStates: DemoState[] = ["normal", "loading", "empty", "error", "long"];

export function isDemoState(name: string | null): name is DemoState {
  return demoStates.includes(name as DemoState);
}

const me: Bettor = { id: "b0000000-0000-4000-8000-000000000000", displayName: "Taras" };
const person = (n: number, displayName: string): Bettor => ({ id: `b0000000-0000-4000-8000-00000000000${n}`, displayName });

const jake = person(1, "Jake");
const luca = person(2, "Luca");
const priya = person(3, "Priya");
const marco = person(4, "Marco");
const dev = person(5, "Dev");
const sam = person(6, "Sam");

const nora = person(9, "Nora");
const omar = person(10, "Omar");
/** People who exist in the demo but are not friends yet, found by exact email. */
const directory: Record<string, Bettor> = {
  "nora@example.com": nora,
  "omar@example.com": omar,
  "jake@example.com": jake,
};

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

/** One change to the demo balance, like a token_transaction row. */
interface Move {
  amount: number;
  reason: TokenReason;
  betId?: string;
  at: string;
}

/** The moves behind sampleBets(), oldest first. They add up to the demo balance. */
function sampleMoves(): Move[] {
  return [
    { amount: 100, reason: "start", at: minutesAgo(9000) },
    { amount: -15, reason: "wager", betId: "4", at: minutesAgo(4 * 1440) },
    { amount: -8, reason: "wager", betId: "8", at: minutesAgo(5000) },
    { amount: 8, reason: "refund", betId: "8", at: minutesAgo(4300) },
    { amount: -20, reason: "wager", betId: "3", at: minutesAgo(2 * 1440) },
    { amount: -10, reason: "wager", betId: "7", at: minutesAgo(1600) },
    { amount: 20, reason: "win", betId: "7", at: minutesAgo(1500) },
    { amount: -5, reason: "wager", betId: "5", at: minutesAgo(6 * 60) },
    { amount: -10, reason: "wager", betId: "6", at: minutesAgo(20) },
  ];
}

function sampleBets(): Bet[] {
  return [
    { id: "1", title: "Bears beat the Packers on Sunday", description: "Regular time only. Overtime counts as a Bears loss.", wager: 10, status: "pending", creator: jake, opponent: me, createdAt: minutesAgo(12) },
    { id: "2", title: "I finish The Three-Body Problem before you", description: "Whole book, no audiobook at 2x.", wager: 5, status: "pending", creator: priya, opponent: me, createdAt: minutesAgo(64) },
    { id: "3", title: "Luca runs the Chicago Half under 1:45", description: "Official chip time from the results page.", wager: 20, status: "active", creator: me, opponent: luca, createdAt: minutesAgo(2 * 1440) },
    { id: "4", title: "Marco makes it through dry January", wager: 15, status: "active", creator: marco, opponent: me, createdAt: minutesAgo(4 * 1440) },
    { id: "5", title: "My flight lands at O'Hare before Dev's", description: "Gate arrival time on the airline app.", wager: 5, status: "active", creator: me, opponent: dev, myVote: me.id, createdAt: minutesAgo(6 * 60) },
    { id: "6", title: "Sam can't hold a plank for 3 minutes", wager: 10, status: "pending", creator: me, opponent: sam, createdAt: minutesAgo(20) },
    { id: "7", title: "The pizza place on Taylor St is open past midnight", wager: 10, status: "settled", creator: me, opponent: jake, winnerId: me.id, createdAt: minutesAgo(1600), resolvedAt: minutesAgo(1500) },
    { id: "8", title: "Who guesses the closer Super Bowl score", wager: 8, status: "void", creator: luca, opponent: me, createdAt: minutesAgo(5000), resolvedAt: minutesAgo(4300) },
  ];
}

function longBets(): Bet[] {
  const bartholomew = person(7, "Bartholomew Alessandro Fitzgerald-Montgomery III");
  const anna = person(8, "Anna-Sofia Kowalczyk-Lindqvist");
  return [
    {
      id: "L1",
      title: "Whoever loses the fantasy football league this season has to run the Lakefront Trail in a full banana costume",
      description:
        "League is the one on the office group chat. Last place after week 17 loses, no matter what happens in the playoffs. The costume has to be a full body banana, not just a hat. The run is at least 5 kilometres, from North Avenue Beach going south, and has to be filmed from start to finish by someone who is not the loser. If it rains, the run moves to the next dry Saturday. If the trail is closed, we pick another route of the same length together. Screenshots of the final standings count as proof.",
      wager: 250,
      status: "pending",
      creator: bartholomew,
      opponent: me,
      createdAt: minutesAgo(3),
    },
    { id: "L2", title: "Supercalifragilisticexpialidociouslylongwordwithoutanyspacesatallinsideit happens", wager: 1, status: "active", creator: me, opponent: anna, createdAt: minutesAgo(90) },
    ...sampleBets().slice(2, 4),
  ];
}

const emptyStats: MyStats = {
  profit: { tokensWon: 0, tokensLost: 0, net: 0 },
  volume: { tokensWagered: 0, tokensHeld: 0 },
  record: { wins: 0, losses: 0, voids: 0 },
  headToHead: [],
  chanceBetterThanCoinFlip: 0.5,
  streaks: { longestWin: 0, longestLoss: 0 },
  maxDrawdown: 0,
};

function sampleStats([a, b, c, d]: Bettor[]): MyStats {
  return {
    profit: { tokensWon: 145, tokensLost: 98, net: 47 },
    volume: { tokensWagered: 331, tokensHeld: 40 },
    record: { wins: 12, losses: 9, voids: 2, winRate: 12 / 21, cleanRate: 21 / 23 },
    headToHead: [
      { friend: a, wins: 5, losses: 2, voids: 1 },
      { friend: b, wins: 2, losses: 4, voids: 0 },
      { friend: c, wins: 3, losses: 1, voids: 1 },
      { friend: d, wins: 2, losses: 2, voids: 0 },
    ],
    nemesis: b,
    bestMatchup: a,
    winRateLowerBound: 0.37,
    chanceBetterThanCoinFlip: 0.74,
    effectiveFriends: 3.6,
    streaks: { current: { result: "win", length: 3 }, longestWin: 5, longestLoss: 3 },
    maxDrawdown: 34,
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const never = () => new Promise<never>(() => {});

/** The moves behind longBets(). The start is large, like a bettor whose history began with a big balance. */
function longMoves(): Move[] {
  return [
    { amount: 128486, reason: "start", at: minutesAgo(90000) },
    { amount: -15, reason: "wager", betId: "4", at: minutesAgo(4 * 1440) },
    { amount: -20, reason: "wager", betId: "3", at: minutesAgo(2 * 1440) },
    { amount: -1, reason: "wager", betId: "L2", at: minutesAgo(90) },
  ];
}

export function createDemoApi(state: DemoState): AmicaApi {
  const moves: Move[] = state === "empty" ? [{ amount: 100, reason: "start", at: minutesAgo(30) }] : state === "long" ? longMoves() : sampleMoves();
  let balance = moves.reduce((sum, m) => sum + m.amount, 0);
  /** Changes the balance and records the move, as the API does in one database transaction. */
  const move = (amount: number, reason: TokenReason, betId: string) => {
    balance += amount;
    moves.push({ amount, reason, betId, at: new Date().toISOString() });
  };
  const friends = state === "long" ? [person(7, "Bartholomew Alessandro Fitzgerald-Montgomery III"), person(8, "Anna-Sofia Kowalczyk-Lindqvist"), jake, luca, priya, marco] : [jake, luca, priya, marco, dev, sam];
  let bets: Bet[] = state === "empty" ? [] : state === "long" ? longBets() : sampleBets();
  // In the error state, each list call fails once, then "Try again" works.
  const failed = new Set<string>();
  const failOnce = (call: string) => {
    if (state !== "error" || failed.has(call)) return;
    failed.add(call);
    throw new ApiError("UnknownError", "The server didn't answer.");
  };
  let requests: Bettor[] = state === "empty" ? [] : [nora];
  let friendList = state === "empty" ? [] : friends;

  const find = (id: string) => {
    const bet = bets.find((b) => b.id === id);
    if (!bet) throw new ApiError("NotFound", "This bet no longer exists.");
    return bet;
  };
  const other = (b: Bet) => (b.creator.id === me.id ? b.opponent : b.creator);

  return {
    me: () => me.id,

    async getMyBalance() {
      if (state === "loading") return never();
      await wait(350);
      return balance;
    },

    async listFriends() {
      if (state === "loading") return never();
      await wait(450);
      return friendList;
    },

    async register(email, displayName) {
      if (state === "loading") return never();
      await wait(500);
      failOnce("register");
      if (directory[email.trim().toLowerCase()]) throw new ApiError("EmailTaken", "An account with this email already exists.");
      return { id: me.id, displayName };
    },

    async login(email, password) {
      if (state === "loading") return never();
      await wait(500);
      failOnce("login");
      if (password.length < 8 || !email.includes("@")) throw new ApiError("Unauthorized", "Wrong email or password.");
    },

    async logout() {
      await wait(200);
    },

    async listMyTransactions() {
      if (state === "loading") return never();
      await wait(450);
      failOnce("listMyTransactions");
      // Newest first, with the balance after each move and the bet as it is now.
      let running = 0;
      const rows: TokenTransaction[] = moves.map((m, i) => {
        running += m.amount;
        const bet = bets.find((b) => b.id === m.betId);
        return {
          id: i + 1, amount: m.amount, reason: m.reason, balanceAfter: running, createdAt: m.at,
          bet: bet && { id: bet.id, title: bet.title, status: bet.status, friend: other(bet) },
        };
      });
      return rows.reverse();
    },

    async getMyStats() {
      if (state === "loading") return never();
      await wait(500);
      failOnce("getMyStats");
      return state === "empty" ? emptyStats : sampleStats(friends.slice(0, 4));
    },

    async getBettorStats(bettorId) {
      if (state === "loading") return never();
      await wait(400);
      const stats: Record<string, BettorStats> = { [jake.id]: { played: 14, won: 7, cleanRate: 0.92 }, [luca.id]: { played: 20, won: 11, cleanRate: 0.85 } };
      return stats[bettorId] ?? { played: 6, won: 3, cleanRate: 1 };
    },

    async searchBettor(email) {
      await wait(400);
      const found = directory[email.trim().toLowerCase()];
      if (!found) throw new ApiError("NotFound", "No bettor with that email.");
      return found;
    },

    async sendFriendRequest(receiverId) {
      await wait(400);
      if (!Object.values(directory).some((b) => b.id === receiverId)) throw new ApiError("NotFound", "No bettor with that email.");
    },

    async listFriendRequests() {
      if (state === "loading") return never();
      await wait(450);
      failOnce("listFriendRequests");
      return requests;
    },

    async answerFriendRequest(senderId, answer) {
      await wait(400);
      const sender = requests.find((r) => r.id === senderId);
      if (!sender) throw new ApiError("NotFound", "This request no longer exists.");
      requests = requests.filter((r) => r.id !== senderId);
      if (answer === "accept") friendList = [...friendList, sender];
    },

    async getBet(betId) {
      if (state === "loading") return never();
      await wait(400);
      failOnce("getBet");
      return { ...find(betId) };
    },

    async listMyBets() {
      if (state === "loading") return never();
      await wait(600);
      failOnce("listMyBets");
      return bets.map((b) => ({ ...b }));
    },

    async createBet(input: CreateBetInput) {
      await wait(500);
      const opponent = friendList.find((f) => f.id === input.opponentId);
      if (!opponent) throw new ApiError("NotFriends", "You can only bet with friends.");
      if (input.wager > balance) throw new ApiError("InsufficientBalance", `You have ${balance} tokens.`);
      const bet: Bet = { id: String(Date.now()), ...input, status: "pending", creator: me, opponent, createdAt: new Date().toISOString() };
      bets = [bet, ...bets];
      move(-input.wager, "wager", bet.id); // the creator's wager is taken when the bet is made
      return { ...bet };
    },

    async cancelBet(betId) {
      await wait(400);
      const bet = find(betId);
      if (bet.creator.id !== me.id) throw new ApiError("NotFound", "This bet no longer exists.");
      if (bet.status !== "pending") throw new ApiError("BetNotPending", "This bet was already answered.");
      move(bet.wager, "refund", bet.id);
      bet.status = "cancelled";
      return { ...bet };
    },

    async answerBet(betId, answer) {
      await wait(450);
      const bet = find(betId);
      if (bet.status !== "pending") throw new ApiError("BetNotPending", "This bet was already answered.");
      if (answer === "accept") {
        if (bet.wager > balance) throw new ApiError("InsufficientBalance", "Not enough tokens for this wager.");
        move(-bet.wager, "wager", bet.id);
        bet.status = "active";
      } else {
        bet.status = "rejected";
        bet.resolvedAt = new Date().toISOString();
      }
      return { ...bet };
    },

    async vote(betId, winnerId) {
      await wait(450);
      const bet = find(betId);
      if (bet.status !== "active") throw new ApiError("BetNotActive", "This bet is not live.");
      if (bet.myVote) throw new ApiError("AlreadyVoted", "You already voted.");
      bet.myVote = winnerId;
      // Demo only: the friend votes the same way a moment later.
      setTimeout(() => {
        bet.status = "settled";
        bet.winnerId = winnerId;
        bet.resolvedAt = new Date().toISOString();
        if (winnerId === me.id) move(bet.wager * 2, "win", bet.id);
        window.dispatchEvent(new CustomEvent("demo:changed", { detail: `${winnerId === me.id ? "You" : other(bet).displayName} won ${bet.wager * 2} tokens` }));
      }, 1800);
      return { ...bet };
    },
  };
}
