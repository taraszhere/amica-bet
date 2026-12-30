// The balance after each change, oldest on the left, as steps: a balance jumps, it doesn't slide.
// The dashed line is where you started. The one authored motion of the page: on the first load,
// the line is drawn from left to right (a cover slides away, so only transform animates).

const width = 300;
const height = 96;
const pad = 10;

interface Props {
  points: number[];
  start: number;
  draw: boolean;
}

export function BalanceLine({ points, start, draw }: Props) {
  const low = Math.min(start, ...points);
  const high = Math.max(start, ...points);
  const y = (value: number) =>
    high === low ? height / 2 : pad + ((high - value) / (high - low)) * (height - 2 * pad);
  const x = (i: number) => (i * width) / points.length;

  const steps = points.slice(1).map((p, i) => `H${x(i + 1)}V${y(p)}`).join("");
  const line = `M0,${y(points[0])}${steps}H${width}`;
  const area = `${line}V${height}H0Z`;
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <svg className="tk-line" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img"
      aria-label={`Your balance went from ${first} to ${last} tokens over ${points.length} changes. You started with ${start}.`}>
      <path className="tk-line-area" d={area} />
      <line className="tk-line-start" x1="0" x2={width} y1={y(start)} y2={y(start)} />
      <path className="tk-line-path" d={line} />
      {draw && <rect className="tk-line-cover" x="0" y="0" width={width} height={height} />}
    </svg>
  );
}
