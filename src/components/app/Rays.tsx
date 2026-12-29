const RAYS = Array.from({ length: 12 }, (_, ray) => {
  const at = (part: number) => {
    const turn = ((ray + part) / 12) * Math.PI * 2;
    return `${(50 + Math.cos(turn) * 50).toFixed(2)} ${(50 + Math.sin(turn) * 50).toFixed(2)}`;
  };
  return `M50 50L${at(0)}L${at(0.5)}z`;
}).join("");

/** A slow sunburst behind something that is being made. Its parent needs `relative` and `overflow-hidden`. */
export function Rays() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute left-1/2 top-1/2 size-[90rem] -translate-1/2 animate-rays text-white/45 motion-reduce:animate-none">
      <path d={RAYS} fill="currentColor" />
    </svg>
  );
}
