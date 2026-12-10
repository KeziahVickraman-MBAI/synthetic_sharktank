// Exporting the tree: a standalone SVG drawn from the layout (the whole tree, not just the part on
// screen), turned into a PNG at twice the size, and the JSON download. Works offline: colours are
// read from the page's own tokens, fonts fall back to system fonts, thumbnails are data URLs.
import { DRIVER_LABEL } from "@/lib/tank/ideas";
import type { TreeLayout } from "@/lib/tank/treeLayout";
import { providerInfo, type Idea, type NoveltyPoint } from "@/lib/tank/types";
import { noveltyTone } from "@/components/ui/novelty";

export interface TreePalette {
  page: string;
  panel: string;
  raised: string;
  text: string;
  muted: string;
  accent: string;
  line: string;
}

/** The colour tokens as the browser resolves them, so the image matches the screen. */
export function readPalette(): TreePalette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    page: v("--color-abyss", "white"),
    panel: v("--color-navy", "white"),
    raised: v("--color-ocean", "whitesmoke"),
    text: v("--color-foam", "black"),
    muted: v("--color-mist", "dimgray"),
    accent: v("--color-cyan", "royalblue"),
    line: v("--color-line-strong", "silver"),
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SANS = "ui-sans-serif, system-ui, 'Helvetica Neue', Arial, sans-serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, monospace";

/** A name on at most two lines of about `max` characters. */
function wrap(name: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of name.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= 2) return lines;
  const rest = lines.slice(1).join(" ");
  return [lines[0], rest.length > max ? `${rest.slice(0, max - 1)}…` : rest];
}

export interface TreeSvgInput {
  layout: TreeLayout;
  ideas: Idea[];
  points: Record<string, NoveltyPoint> | undefined;
  closed: Set<string>;
  /** Idea id -> data URL of its 3D thumbnail, where one exists. */
  thumbs: Record<string, string>;
  palette: TreePalette;
  title: string;
  subtitle: string;
  footer: string;
}

/** The whole tree as one SVG document: names, novelty numbers, driver labels and thumbnails. */
export function buildTreeSvg({ layout, ideas, points, closed, thumbs, palette: c, title, subtitle, footer }: TreeSvgInput): { svg: string; width: number; height: number } {
  const HEAD = 96;
  const FOOT = 48;
  const { nodeH } = layout.options;
  const width = Math.max(layout.width, 720);
  const height = HEAD + layout.height + FOOT;
  const dx = (width - layout.width) / 2;
  const byId = new Map(ideas.map((i) => [i.id, i]));
  const out: string[] = [];

  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${SANS}">`);
  out.push(`<defs><clipPath id="thumb" clipPathUnits="objectBoundingBox"><rect width="1" height="1" rx="0.2"/></clipPath></defs>`);
  out.push(`<rect width="${width}" height="${height}" fill="${c.page}"/>`);
  out.push(`<text x="32" y="40" font-size="12" letter-spacing="1.6" fill="${c.muted}">IDEA TREE</text>`);
  out.push(`<text x="32" y="66" font-size="20" font-weight="700" fill="${c.text}">${esc(title.length > 110 ? `${title.slice(0, 109)}…` : title)}</text>`);
  out.push(`<text x="32" y="86" font-size="12" fill="${c.muted}">${esc(subtitle.length > 160 ? `${subtitle.slice(0, 159)}…` : subtitle)}</text>`);
  out.push(`<g transform="translate(${dx} ${HEAD})">`);

  for (const e of layout.edges) {
    const shut = closed.has(e.to);
    const far = !shut && noveltyTone(points?.[e.to]?.index) === "glow";
    out.push(`<path d="${e.d}" fill="none" stroke="${far ? c.accent : c.line}" stroke-width="2" stroke-linecap="round"${shut ? ' stroke-dasharray="4 6"' : ""}/>`);
  }

  for (const n of layout.nodes) {
    const idea = byId.get(n.id);
    if (!idea) continue;
    const index = points?.[n.id]?.index;
    const shut = closed.has(n.id);
    const tone = shut ? "unknown" : noveltyTone(index);
    const tx = n.cx - 28;
    out.push(`<g opacity="${shut ? 0.4 : tone === "faded" ? 0.65 : 1}">`);
    out.push(`<rect x="${tx}" y="${n.y}" width="56" height="56" rx="12" fill="${c.raised}"/>`);
    if (thumbs[n.id]) out.push(`<image href="${thumbs[n.id]}" x="${tx}" y="${n.y}" width="56" height="56" preserveAspectRatio="xMidYMid meet" clip-path="url(#thumb)"/>`);
    else {
      const initials = idea.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");
      out.push(`<text x="${n.cx}" y="${n.y + 33}" text-anchor="middle" font-family="${MONO}" font-size="15" font-weight="600" fill="${c.muted}">${esc(initials)}</text>`);
    }
    out.push(`<rect x="${tx}" y="${n.y}" width="56" height="56" rx="12" fill="none" stroke="${tone === "glow" ? c.accent : c.line}" stroke-width="${tone === "glow" ? 2.5 : 1}"/>`);
    wrap(idea.name, 20).forEach((line, k) => out.push(`<text x="${n.cx}" y="${n.y + 74 + k * 15}" text-anchor="middle" font-size="13" font-weight="600" fill="${c.text}">${esc(line)}</text>`));
    const flags = `${idea.shortlisted ? " · shortlisted" : ""}${idea.pruned ? " · pruned" : ""}`;
    out.push(`<text x="${n.cx}" y="${n.y + nodeH - 4}" text-anchor="middle" font-family="${MONO}" font-size="12" font-weight="600" fill="${tone === "glow" ? c.accent : tone === "faded" ? c.muted : c.text}">${index === undefined ? "–" : Math.round(index)}<tspan font-family="${SANS}" font-weight="400" fill="${c.muted}"> novelty${flags}</tspan></text>`);
    // Who drove this branch, sitting on the branch line under the idea.
    const who = `${DRIVER_LABEL[idea.driver]} · ${providerInfo(idea.provider).label}`;
    const w = who.length * 6.1 + 20;
    out.push(`<rect x="${n.cx - w / 2}" y="${n.y + nodeH + 6}" width="${w}" height="20" rx="10" fill="${c.panel}" stroke="${c.line}"/>`);
    out.push(`<text x="${n.cx}" y="${n.y + nodeH + 20}" text-anchor="middle" font-size="11" fill="${c.muted}">${esc(who)}</text>`);
    out.push(`</g>`);
  }

  out.push(`</g>`);
  out.push(`<text x="32" y="${height - 20}" font-size="11" fill="${c.muted}">${esc(footer)}</text>`);
  out.push(`</svg>`);
  return { svg: out.join(""), width, height };
}

/** Draw an SVG document onto a canvas and return it as a PNG. */
export async function svgToPng(svg: string, width: number, height: number, background: string, scale = 2): Promise<Blob> {
  // Stay inside what browsers will allocate for one canvas.
  const k = Math.min(scale, 12000 / width, 12000 / height);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("The browser could not draw the tree as an image."));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The browser could not draw the tree as an image.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The browser could not save the image."))), "image/png"));
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
