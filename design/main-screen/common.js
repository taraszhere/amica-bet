// Shared sample data and bet rules for the five main-screen versions.
// Names and bets are invented. The rules follow the Smithy models:
// pending -> accepted (active) or rejected; both vote; agree = settled, disagree = void.
(function () {
  const me = { id: "me", name: "You", initials: "TZ", hue: 210 };
  const friends = [
    { id: "jake", name: "Jake", full: "Jake Morrison", initials: "JM", hue: 18, won: 7, clean: 92 },
    { id: "luca", name: "Luca", full: "Luca Ferri", initials: "LF", hue: 160, won: 11, clean: 85 },
    { id: "priya", name: "Priya", full: "Priya Shah", initials: "PS", hue: 330, won: 4, clean: 100 },
    { id: "marco", name: "Marco", full: "Marco Bellini", initials: "MB", hue: 40, won: 9, clean: 78 },
    { id: "dev", name: "Dev", full: "Dev Patel", initials: "DP", hue: 260, won: 3, clean: 100 },
    { id: "sam", name: "Sam", full: "Sam Ortiz", initials: "SO", hue: 190, won: 5, clean: 90 },
  ];
  const byId = Object.fromEntries([me, ...friends].map((p) => [p.id, p]));

  const bets = [
    { id: "b1", title: "Bears beat the Packers on Sunday", desc: "Regular time only. Overtime counts as a Bears loss.", wager: 10, status: "pending", creator: "jake", opponent: "me", ago: "12 min" },
    { id: "b2", title: "I finish The Three-Body Problem before you", desc: "Whole book, no audiobook at 2x.", wager: 5, status: "pending", creator: "priya", opponent: "me", ago: "1 h" },
    { id: "b3", title: "Luca runs the Chicago Half under 1:45", desc: "Official chip time from the results page.", wager: 20, status: "active", creator: "me", opponent: "luca", myVote: null, ago: "2 d" },
    { id: "b4", title: "Marco makes it through dry January", desc: "", wager: 15, status: "active", creator: "marco", opponent: "me", myVote: null, ago: "4 d" },
    { id: "b5", title: "My flight lands at O'Hare before Dev's", desc: "Gate arrival time on the airline app.", wager: 5, status: "active", creator: "me", opponent: "dev", myVote: "me", ago: "6 h" },
    { id: "b6", title: "Sam can't hold a plank for 3 minutes", desc: "", wager: 10, status: "pending", creator: "me", opponent: "sam", ago: "20 min" },
    { id: "b7", title: "The pizza place on Taylor St is open past midnight", desc: "", wager: 10, status: "settled", creator: "me", opponent: "jake", winner: "me", ago: "yesterday" },
    { id: "b8", title: "Who guesses the closer Super Bowl score", desc: "", wager: 8, status: "void", creator: "luca", opponent: "me", ago: "3 d" },
  ];

  const state = { balance: 82, bets, toast: "" };
  const listeners = [];
  const emit = () => listeners.forEach((f) => f(state));

  function other(b) { return byId[b.creator === "me" ? b.opponent : b.creator]; }
  function held() { return state.bets.filter((b) => b.status === "active").reduce((s, b) => s + b.wager, 0); }
  function stage(b) {
    if (b.status === "pending") return b.opponent === "me" ? "answer" : "sent";
    if (b.status === "active") return b.myVote ? "waiting" : "vote";
    return b.status; // settled, void, rejected
  }
  // Groups in the order the main screen shows them.
  function groups() {
    const g = { move: [], live: [], waiting: [], done: [] };
    for (const b of state.bets) {
      const s = stage(b);
      if (s === "answer") g.move.push(b);
      else if (b.status === "active") g.live.push(b);
      else if (s === "sent") g.waiting.push(b);
      else g.done.push(b);
    }
    return g;
  }
  function label(b) {
    const o = other(b).name;
    return {
      answer: `${o} challenged you`,
      vote: "Running. Vote when it's decided",
      waiting: `You voted. Waiting on ${o}`,
      sent: `Waiting for ${o} to accept`,
      settled: b.winner === "me" ? `You won ${b.wager * 2}` : `${o} won`,
      void: "Votes didn't match. Wagers back",
      rejected: `${o} said no`,
    }[stage(b)];
  }
  function toast(msg) {
    state.toast = msg; emit();
    clearTimeout(toast.t); toast.t = setTimeout(() => { state.toast = ""; emit(); }, 2600);
  }
  function find(id) { return state.bets.find((b) => b.id === id); }

  function accept(id) {
    const b = find(id);
    if (state.balance < b.wager) return toast("Not enough tokens for this wager");
    b.status = "active"; b.myVote = null; state.balance -= b.wager;
    toast(`Bet on. ${b.wager} tokens held from each of you`);
  }
  function reject(id) { const b = find(id); b.status = "rejected"; toast(`You said no to ${other(b).name}`); }
  function vote(id, winnerId) {
    const b = find(id); b.myVote = winnerId; emit();
    // Demo only: the friend votes the same way a moment later.
    setTimeout(() => {
      b.status = "settled"; b.winner = winnerId; b.ago = "just now";
      if (winnerId === "me") state.balance += b.wager * 2;
      toast(winnerId === "me" ? `You won ${b.wager * 2} tokens` : `${other(b).name} takes the pool`);
    }, 1400);
  }
  function create({ friendId, title, wager }) {
    title = (title || "").trim(); wager = Number(wager);
    if (!friendId) return "Pick a friend";
    if (!title) return "Say what the bet is";
    if (title.length > 100) return "Keep it under 100 characters";
    if (!(wager >= 1)) return "Wager at least 1 token";
    if (wager > state.balance) return `You have ${state.balance} tokens`;
    state.bets.unshift({ id: "n" + Date.now(), title, desc: "", wager, status: "pending", creator: "me", opponent: friendId, ago: "now" });
    toast(`Sent to ${byId[friendId].name}`);
    return "";
  }
  function avatar(p, size = 40) {
    return `<span class="av" style="--h:${p.hue};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px" aria-hidden="true">${p.initials}</span>`;
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  window.AB = {
    me, friends, byId, state, other, held, stage, groups, label, accept, reject, vote, create, avatar, esc, toast,
    subscribe(f) { listeners.push(f); f(state); },
    versions: ["Stories", "Ticker", "Matchup", "Sentence", "Lanes"],
  };
})();

// Version switcher shown at the bottom left of every version.
function versionBar(current) {
  const n = AB.versions.map((v, i) => `<a href="v${i + 1}.html" ${i + 1 === current ? 'aria-current="page"' : ""}>${i + 1}</a>`).join("");
  const el = document.createElement("nav");
  el.className = "vbar"; el.setAttribute("aria-label", "Design versions");
  el.innerHTML = `<a href="index.html" class="vhome">All</a>${n}`;
  document.body.appendChild(el);
  const s = document.createElement("style");
  s.textContent = `.vbar{position:fixed;left:8px;bottom:calc(92px + env(safe-area-inset-bottom));z-index:99;display:flex;gap:2px;padding:3px;border-radius:999px;background:rgba(20,20,24,.82);backdrop-filter:blur(8px);font:600 12px/1 system-ui,sans-serif}
  .vbar a{color:#fff;text-decoration:none;min-width:28px;height:28px;display:grid;place-items:center;border-radius:999px;padding:0 8px;opacity:.7}
  .vbar a[aria-current]{background:#fff;color:#111;opacity:1}.vbar .vhome{opacity:.9}.toast:empty{visibility:hidden}`;
  document.head.appendChild(s);
}

// Buttons for a bet's next step. Each version styles .btn, .btn.pri and .btn.ghost.
function actionsHTML(b) {
  const o = AB.other(b), s = AB.stage(b);
  if (s === "answer") return `<button class="btn pri" data-act="accept" data-id="${b.id}">Accept ${b.wager}</button><button class="btn ghost" data-act="reject" data-id="${b.id}">Pass</button>`;
  if (s === "vote") return `<button class="btn pri" data-act="vote-me" data-id="${b.id}">I won</button><button class="btn ghost" data-act="vote-them" data-id="${b.id}">${AB.esc(o.name)} won</button>`;
  return "";
}
// One click handler for every version: any element with data-act runs that step.
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (!t) return;
  const id = t.dataset.id, b = AB.state.bets.find((x) => x.id === id);
  ({
    accept: () => AB.accept(id),
    reject: () => AB.reject(id),
    "vote-me": () => AB.vote(id, "me"),
    "vote-them": () => AB.vote(id, AB.other(b).id),
  })[t.dataset.act]?.();
});
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
