import { encode } from "uqr";

/** Quiet space around the code, in modules. The QR standard asks for four. */
const BORDER = 4;

function modules(value: string) {
  return encode(value, { ecc: "M", border: BORDER }).data;
}

export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const rows = modules(value);
  const path = rows.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  return (
    <svg viewBox={`0 0 ${rows.length} ${rows.length}`} role="img" aria-label={label} shapeRendering="crispEdges" className={className}>
      <rect width="100%" height="100%" fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

/** The same code as a PNG for posters, about 1,000 pixels wide. */
export function qrPng(value: string): string {
  const rows = modules(value);
  const scale = Math.ceil(1000 / rows.length);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = rows.length * scale;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000";
  rows.forEach((row, y) => row.forEach((on, x) => on && context.fillRect(x * scale, y * scale, scale, scale)));
  return canvas.toDataURL("image/png");
}
