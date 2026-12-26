// A stand-in for the real API while the backend services are being built.
// It follows the Smithy rules: pending -> active or rejected; both vote;
// same winner = settled, different winner = void with wagers back.
// The page hash picks a demo state: #loading, #empty, #error or #long.

import { ApiError, type AmicaApi, type Bet, type Bettor, type CreateBetInput } from "../api/types";

export type DemoState = "normal" | "loading" | "empty" | "error" | "long";

export function demoStateFromHash(hash: string): DemoState {
  const name = hash.replace("#", "");
  return name === "loading" || name === "empty" || name === "error" || name === "long" ? name : "normal";
}

const me: Bettor = { id: "b0000000-0000-4000-8000-000000000000", displayName: "Taras" };
const person = (n: number, displayName: string): Bettor => ({ id: `b0000000-0000-4000-8000-00000000000${n}`, displayName });

const jake = person(1, "Jake");
const luca = person(2, "Luca");
const priya = person(3, "Priya");
const marco = person(4, "Marco");
const dev = person(5, "Dev");
const sam = person(6, "Sam");

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const never = () => new Promise<never>(() => {});

export function createDemoApi(state: DemoState): AmicaApi {
  let balance = state === "long" ? 128450 : 82;
  const friends = state === "long" ? [person(7, "Bartholomew Alessandro Fitzgerald-Montgomery III"), person(8, "Anna-Sofia Kowalczyk-Lindqvist"), jake, luca, priya, marco] : [jake, luca, priya, marco, dev, sam];
  let bets: Bet[] = state === "empty" ? [] : state === "long" ? longBets() : sampleBets();
  let failNextList = state === "error";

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
      return friends;
    },

    async listMyBets() {
      if (state === "loading") return never();
      await wait(600);
      if (failNextList) {
        failNextList = false; // "Try again" works the second time.
        throw new ApiError("UnknownError", "The server didn't answer.");
      }
      return bets.map((b) => ({ ...b }));
    },

    async createBet(input: CreateBetInput) {
      await wait(500);
      const opponent = friends.find((f) => f.id === input.opponentId);
      if (!opponent) throw new ApiError("NotFriends", "You can only bet with friends.");
      if (input.wager > balance) throw new ApiError("InsufficientBalance", `You have ${balance} tokens.`);
      const bet: Bet = { id: String(Date.now()), ...input, status: "pending", creator: me, opponent, createdAt: new Date().toISOString() };
      bets = [bet, ...bets];
      return { ...bet };
    },

    async answerBet(betId, answer) {
      await wait(450);
      const bet = find(betId);
      if (bet.status !== "pending") throw new ApiError("BetNotPending", "This bet was already answered.");
      if (answer === "accept") {
        if (bet.wager > balance) throw new ApiError("InsufficientBalance", "Not enough tokens for this wager.");
        balance -= bet.wager;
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
        if (winnerId === me.id) balance += bet.wager * 2;
        window.dispatchEvent(new CustomEvent("demo:changed", { detail: `${winnerId === me.id ? "You" : other(bet).displayName} won ${bet.wager * 2} tokens` }));
      }, 1800);
      return { ...bet };
    },
  };
}
