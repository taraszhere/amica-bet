import { Avatar } from "../Avatar";

const jake = { id: "b0000000-0000-4000-8000-000000000001", displayName: "Jake" };

/**
 * A settled bet in the real card style, shown next to the form on wide screens so a
 * first-time visitor sees what a bet looks like. Decoration only: the text above says the same.
 */
export function ExampleBet() {
  return (
    <div className="card example-bet stage-won" aria-hidden="true">
      <div className="row who">
        <Avatar bettor={jake} size={34} />
        <span className="who-name">Jake</span>
        <span className="who-time">· Sunday</span>
      </div>
      <p className="bet-title">Bears beat the Packers on Sunday</p>
      <div className="row meta">
        <span className="pool num">10 tokens each · pool 20</span>
        <span className="status"><span className="dot" />Both voted. You won 20 tokens</span>
      </div>
    </div>
  );
}
