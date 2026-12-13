// Draws the home-screen icons for the installable phone app (public/icons/), in the deck's cartoon
// style: the fin mark on a warm-white sticker with a navy ink outline and a hard blue offset shadow,
// on the cream page. Run: node scripts/make-app-icons.mjs  (uses sharp, which Next.js installs).
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const CREAM = "#faf5ea";
const PAPER = "#fffdf8";
const INK = "#1e3348";
const BLUE = "#2f6fb0";
const out = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public", "icons");
fs.mkdirSync(out, { recursive: true });

// The fin mark (src/components/tank/Fin.tsx), drawn on a 32-unit grid.
const fin = (x, y, s) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M5 25 C 9 14, 15 6, 24 4 C 21 11, 21 18, 25 25 Z" fill="${INK}" />
    <path d="M2 27 C 6 25, 9 25, 12 27 S 19 29, 23 27 S 28 25, 30 27" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity="0.55" />
  </g>`;

/** `inset`: how far the sticker sits from the edge (maskable icons keep it inside the safe zone). */
const svg = (inset) => {
  const S = 512;
  const card = S - inset * 2;
  const shadow = Math.round(card * 0.045);
  const r = Math.round(card * 0.2);
  const stroke = Math.round(card * 0.035);
  const w = card - shadow;
  const finSize = w * 0.62;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <rect width="${S}" height="${S}" fill="${CREAM}" />
  <rect x="${inset + shadow}" y="${inset + shadow}" width="${w}" height="${w}" rx="${r}" fill="${BLUE}" />
  <rect x="${inset + stroke / 2}" y="${inset + stroke / 2}" width="${w - stroke}" height="${w - stroke}" rx="${r}" fill="${PAPER}" stroke="${INK}" stroke-width="${stroke}" />
  ${fin(inset + (w - finSize) / 2, inset + (w - finSize) / 2 - w * 0.02, finSize / 32)}
</svg>`;
};

const any = svg(40); // regular icon: the sticker nearly fills the square
const maskable = svg(104); // maskable: the sticker stays inside the central 80% safe zone
const apple = svg(64); // iOS rounds the corners itself, so a little margin is enough
fs.writeFileSync(path.join(out, "icon.svg"), any);
const jobs = [
  [any, "icon-192.png", 192],
  [any, "icon-512.png", 512],
  [maskable, "icon-maskable-192.png", 192],
  [maskable, "icon-maskable-512.png", 512],
  [apple, "apple-touch-icon.png", 180], // no transparency: iOS would fill it with black
];
for (const [source, name, size] of jobs) {
  await sharp(Buffer.from(source)).resize(size, size).flatten({ background: CREAM }).png().toFile(path.join(out, name));
  console.log("wrote", name);
}
