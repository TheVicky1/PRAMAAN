import { HOME, STOPS } from "@/lib/yatra/stops";

const POINTS = [HOME, ...STOPS, HOME];
const line = (points: ReadonlyArray<{ x: number; y: number }>) =>
  points.map((point) => `${point.x},${point.y}`).join(" ");

/** Where each city name sits so that it clears the track. */
const LABEL: Record<string, { dx: number; dy: number; anchor: "start" | "middle" | "end" }> = {
  Delhi: { dx: 18, dy: -4, anchor: "start" },
  Kolkata: { dx: 12, dy: 4, anchor: "start" },
  Chennai: { dx: 12, dy: 6, anchor: "start" },
  Bengaluru: { dx: -12, dy: 6, anchor: "end" },
  Hyderabad: { dx: 11, dy: -5, anchor: "start" },
  Mumbai: { dx: -2, dy: 24, anchor: "middle" },
  Amritsar: { dx: 13, dy: 2, anchor: "start" },
};

/** `reached` counts the stops behind the train. The last leg is the way home. */
export function RouteMap({ reached, home }: { reached: number; home: boolean }) {
  const passed = POINTS.slice(0, home ? POINTS.length : reached + 1);
  const train = passed[passed.length - 1];
  return (
    <svg viewBox="0 0 296 300" className="h-auto max-h-full w-full" role="img" aria-label="Railway route: Delhi, Kolkata, Chennai, Bengaluru, Hyderabad, Mumbai, Amritsar and back to Delhi">
      <polyline points={line(POINTS)} fill="none" stroke="var(--color-ink)" strokeOpacity="0.28" strokeWidth="3" strokeDasharray="3 6" />
      <polyline points={line(passed)} fill="none" stroke="var(--color-ink)" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={line(passed)} fill="none" stroke="var(--color-paper)" strokeWidth="2" strokeDasharray="5 5" strokeLinejoin="round" />
      {[HOME, ...STOPS].map((stop, index) => (
        <g key={stop.city}>
          <circle cx={stop.x} cy={stop.y} r="6.5" stroke="var(--color-ink)" strokeWidth="2.5" fill={index <= reached ? "var(--color-signal)" : "var(--color-paper)"} />
          <text x={stop.x + LABEL[stop.city].dx} y={stop.y + LABEL[stop.city].dy} textAnchor={LABEL[stop.city].anchor} fontSize="12.5" fontWeight="600" fill="var(--color-ink)">
            {stop.city}
          </text>
        </g>
      ))}
      <g className="motion-safe:transition-transform motion-safe:duration-1000" style={{ transform: `translate(${train.x}px, ${train.y}px)` }}>
        <rect x="-13" y="-10" width="26" height="17" rx="5" fill="var(--color-geru)" stroke="var(--color-ink)" strokeWidth="2.5" />
        <rect x="-8" y="-6" width="6" height="5" fill="var(--color-paper)" />
        <rect x="2" y="-6" width="6" height="5" fill="var(--color-paper)" />
        <circle cx="-6" cy="8" r="3" fill="var(--color-ink)" />
        <circle cx="6" cy="8" r="3" fill="var(--color-ink)" />
      </g>
    </svg>
  );
}
