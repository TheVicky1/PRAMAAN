/** Artwork drawn at load time so it uses the page's own fonts: the letter blocks and the lit screens. */

const INK = "#1b1642";

export interface LivePrint {
  canvas: HTMLCanvasElement;
  /** Areas a screen in the scene can show, as [x, y, width, height] in texture space. */
  cells: [number, number, number, number][];
}

type Script = "devanagari" | "tamil" | "telugu" | "kannada" | "malayalam" | "bengali" | "gujarati" | "gurmukhi" | "odia";

function family(name: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || "sans-serif";
}
const native = (script: Script) => family(`--font-noto-${script}`);

async function load(entries: { font: string; text: string }[]) {
  // A font that fails to load falls back to the system's, so it never blocks the scene.
  await Promise.allSettled(entries.map(({ font, text }) => document.fonts.load(font, text)));
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is not available");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

/** The first letter of "name" or a vowel, one per script. */
export const LETTERS: { text: string; script: Script }[] = [
  { text: "अ", script: "devanagari" },
  { text: "அ", script: "tamil" },
  { text: "అ", script: "telugu" },
  { text: "ಅ", script: "kannada" },
  { text: "അ", script: "malayalam" },
  { text: "অ", script: "bengali" },
  { text: "ना", script: "devanagari" },
  { text: "અ", script: "gujarati" },
  { text: "ਅ", script: "gurmukhi" },
  { text: "ଅ", script: "odia" },
];

export const LETTER_ROW = 5 / 8;

export async function printDay(): Promise<LivePrint> {
  const brand = family("--font-anek-latin");
  const display = family("--font-yatra");
  const hindi = native("devanagari");
  await load([
    ...LETTERS.map(({ text, script }) => ({ font: `700 150px ${native(script)}`, text })),
    { font: `700 60px ${brand}`, text: "Aa" },
    { font: `60px ${display}`, text: "Aa" },
    { font: `700 60px ${hindi}`, text: "ऐश्वर्या मिश्रा" },
  ]);
  const { canvas, context: c } = createCanvas(2048, 2048);

  // The post on the monitor.
  c.fillStyle = "#fff8e9";
  c.fillRect(0, 0, 2048, 1176);
  c.fillStyle = INK;
  c.fillRect(0, 0, 2048, 96);
  c.fillStyle = "#fff";
  c.font = `600 50px ${brand}`;
  c.fillText("Your post is ready", 60, 66);
  c.fillStyle = "#0b6f67";
  c.beginPath();
  c.arc(150, 230, 62, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.font = `700 62px ${brand}`;
  c.fillText("A", 150, 252);
  c.textAlign = "left";
  c.fillStyle = INK;
  c.font = `700 64px ${brand}`;
  c.fillText("Aishwarya Mishra", 245, 222);
  c.font = `400 46px ${brand}`;
  c.fillText("Speaker, Sangam Tech Fest", 245, 280);
  c.font = `500 60px ${brand}`;
  ["My badge says my name", "right, in English and in", "Hindi. See you at", "Sangam Tech Fest!"].forEach((line, i) => c.fillText(line, 90, 430 + i * 82));
  c.fillStyle = "#b93a20";
  c.fillText("#SangamTechFest", 90, 790);
  [["LinkedIn", "#2f44e0"], ["WhatsApp", "#0b6f67"], ["X", INK]].reduce((x, [label, color]) => {
    c.font = `700 52px ${brand}`;
    const width = c.measureText(label).width + 80;
    c.fillStyle = color;
    c.fillRect(x, 940, width, 110);
    c.fillStyle = "#fff";
    c.fillText(label, x + 40, 1012);
    return x + width + 28;
  }, 90);
  c.fillStyle = "#ffc72c";
  c.fillRect(1080, 170, 880, 920);
  c.lineWidth = 10;
  c.strokeStyle = INK;
  c.strokeRect(1080, 170, 880, 920);
  c.fillStyle = "#fff";
  c.fillRect(1160, 330, 720, 590);
  c.strokeRect(1160, 330, 720, 590);
  c.fillStyle = INK;
  c.font = `76px ${display}`;
  c.fillText("Sangam Tech Fest", 1160, 280);
  c.font = `700 150px ${hindi}`;
  c.fillText("ऐश्वर्या", 1215, 530);
  c.fillText("मिश्रा", 1215, 705);
  c.font = `600 68px ${brand}`;
  c.fillText("Aishwarya Mishra", 1215, 845);
  c.font = `600 56px ${brand}`;
  c.fillText("I’m speaking!", 1160, 1025);

  // One letter per block.
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  LETTERS.forEach(({ text, script }, i) => {
    const x = (i % 8) * 256;
    const y = 1280 + Math.floor(i / 8) * 256;
    c.lineWidth = 7;
    c.strokeRect(x + 22, y + 22, 212, 212);
    c.font = `700 150px ${native(script)}`;
    const box = c.measureText(text);
    const height = box.actualBoundingBoxAscent - box.actualBoundingBoxDescent;
    const shrink = Math.min(1, 176 / box.width);
    c.save();
    c.translate(x + 128, y + 128);
    c.scale(shrink, shrink);
    c.fillText(text, 0, height / 2);
    c.restore();
  });
  return { canvas, cells: [[0, 1 - 1176 / 2048, 1, 1176 / 2048]] };
}

const FAREWELLS: { text: string; script: Script }[] = [
  { text: "फिर मिलेंगे", script: "devanagari" },
  { text: "மீண்டும் சந்திப்போம்", script: "tamil" },
  { text: "మళ్ళీ కలుద్దాం", script: "telugu" },
  { text: "ಮತ್ತೆ ಸಿಗೋಣ", script: "kannada" },
  { text: "വീണ്ടും കാണാം", script: "malayalam" },
  { text: "আবার দেখা হবে", script: "bengali" },
  { text: "पुन्हा भेटू", script: "devanagari" },
  { text: "ફરી મળીશું", script: "gujarati" },
  { text: "ਫਿਰ ਮਿਲਾਂਗੇ", script: "gurmukhi" },
  { text: "ପୁଣି ଦେଖା ହେବ", script: "odia" },
];

/** "See you again" in all ten languages, one after another on the stage screen. */
export async function printClosing(): Promise<LivePrint> {
  const brand = family("--font-anek-latin");
  await load([
    ...FAREWELLS.map(({ text, script }) => ({ font: `700 150px ${native(script)}`, text })),
    { font: `600 60px ${brand}`, text: "Aa" },
  ]);
  const width = 1024;
  const height = 528;
  const { canvas, context: c } = createCanvas(width * 2, height * 5);
  c.textAlign = "center";
  c.fillStyle = INK;
  const cells = FAREWELLS.map(({ text, script }, i): LivePrint["cells"][number] => {
    const x = (i % 2) * width;
    const y = Math.floor(i / 2) * height;
    c.lineWidth = 12;
    c.strokeStyle = INK;
    c.strokeRect(x + 6, y + 6, width - 12, height - 12);
    c.font = `700 168px ${native(script)}`;
    const size = Math.min(168, (168 * 860) / c.measureText(text).width);
    c.font = `700 ${size}px ${native(script)}`;
    c.fillText(text, x + width / 2, y + 245);
    c.font = `600 58px ${brand}`;
    c.fillText("See you again", x + width / 2, y + 345);
    for (let bar = 0; bar < 61; bar++) {
      const size = 10 + 84 * Math.abs(Math.sin(bar * 0.41 + i) * Math.cos(bar * 0.17 + i * 0.6));
      c.fillRect(x + width / 2 - 366 + bar * 12, y + 430 - size / 2, 6, size);
    }
    return [x / canvas.width, 1 - (y + height) / canvas.height, width / canvas.width, height / canvas.height];
  });
  return { canvas, cells };
}
