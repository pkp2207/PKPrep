const WIDTH = 120;
const HEIGHT = 36;
const PADDING = 5;

/**
 * Trend of recent scores on a fixed 0-100 scale. The history is drawn in a
 * muted ink and only the latest point takes the accent colour.
 */
export function Sparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;

  const step = (WIDTH - PADDING * 2) / (scores.length - 1);
  const points = scores.map((score, index) => ({
    x: PADDING + index * step,
    y: PADDING + (1 - Math.min(100, Math.max(0, score)) / 100) * (HEIGHT - PADDING * 2),
  }));
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={WIDTH}
      height={HEIGHT}
      role="img"
      aria-label={`Scores of your last ${scores.length} attempts, oldest to newest: ${scores.join(", ")}`}
      className="shrink-0"
    >
      <polyline
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-muted-foreground/60"
      />
      <circle
        cx={last.x}
        cy={last.y}
        r={4}
        strokeWidth={2}
        className="fill-primary stroke-card"
      />
    </svg>
  );
}
