import { domToCanvas } from "modern-screenshot";

/** A6 at 300 dots per inch is 1240 wide. */
const PICTURE_WIDTH = 1240;
/** A6 in PDF points, with a margin most printers can manage. */
const PAGE = { width: 297.64, height: 419.53, margin: 11.34 };

/** A safe file name in any script. Give it names, never a card id. */
export function fileName(parts: string[], extension: string): string {
  const name = parts.join(" ").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").slice(0, 80).replace(/^-|-$/g, "");
  return `${name || "badge"}.${extension}`;
}

/** `document.fonts.ready` can be true before a new script's font has even been asked for. */
async function fontsFor(node: HTMLElement): Promise<void> {
  const written = Array.from(node.querySelectorAll<HTMLElement>("*")).filter((part) => part.childElementCount === 0 && part.textContent?.trim());
  await Promise.all(written.map((part) => document.fonts.load(getComputedStyle(part).font, part.textContent!).catch(() => undefined)));
  await document.fonts.ready;
}

/** Another website can refuse to have its logo copied into a picture. */
async function mayCopy(image: HTMLImageElement): Promise<boolean> {
  if (image.src.startsWith("data:")) return true;
  return fetch(image.src, { mode: "cors" }).then((reply) => reply.ok, () => false);
}

export interface Picture {
  canvas: HTMLCanvasElement;
  /** True when the event's logo could not be put in. */
  logoMissing: boolean;
}

/** Draws part of the page as a picture `width` pixels wide, in the fonts it has on screen. */
export async function takePicture(node: HTMLElement, width = PICTURE_WIDTH): Promise<Picture> {
  await fontsFor(node);
  const images = Array.from(node.querySelectorAll("img"));
  const refused = new Set<Node>();
  await Promise.all(images.map(async (image) => { if (!(await mayCopy(image))) refused.add(image); }));
  const canvas = await domToCanvas(node, {
    scale: width / node.offsetWidth,
    backgroundColor: "#ffffff",
    filter: (part) => !refused.has(part),
  });
  return { canvas, logoMissing: refused.size > 0 };
}

export const toFile = (canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg", name: string) =>
  new Promise<File>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(new File([blob], name, { type })) : reject(new Error("No picture"))), type, 0.95)
  );

/** One A6 page with the picture as large as it fits, in the middle. */
export function pdfPage(jpeg: Uint8Array, width: number, height: number): Uint8Array {
  const scale = Math.min((PAGE.width - 2 * PAGE.margin) / width, (PAGE.height - 2 * PAGE.margin) / height);
  const [w, h] = [width * scale, height * scale];
  const place = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((PAGE.width - w) / 2).toFixed(2)} ${((PAGE.height - h) / 2).toFixed(2)} cm /Card Do Q`;

  const encode = (text: string) => new TextEncoder().encode(text);
  const parts: Uint8Array[] = [];
  const starts: number[] = [];
  let size = 0;
  const add = (part: Uint8Array) => {
    parts.push(part);
    size += part.length;
  };
  const object = (body: string, data?: Uint8Array) => {
    starts.push(size);
    add(encode(`${starts.length} 0 obj\n${body}\n`));
    if (data) {
      add(encode("stream\n"));
      add(data);
      add(encode("\nendstream\n"));
    }
    add(encode("endobj\n"));
  };

  add(encode("%PDF-1.4\n"));
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /XObject << /Card 4 0 R >> >> /Contents 5 0 R >>`);
  object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  object(`<< /Length ${place.length} >>`, encode(place));
  const table = size;
  add(encode(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((start) => `${String(start).padStart(10, "0")} 00000 n \n`).join("")}`));
  add(encode(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`));

  const file = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

export function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  // Some phones read the file a moment after the tap.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
