#!/usr/bin/env node
// Adds real, sourced pitch decisions to the Sharks' case books (config/tank/shark-cases.json).
//
//   node scripts/import-shark-cases.mjs <file.csv|file.json> [--dry-run] [--replace]
//
// One row per case. Columns (CSV header or JSON keys), in any order:
//   shark      required  parks | bucks | sparks | snarks
//   investor   optional  the real investor whose decision it was. Defaults to the one the Shark is
//                        modelled on; required for sparks (Barbara Corcoran or Daymond John).
//   product    required  short product or company name
//   what       optional  one sentence: what the product is
//   year       required  a year or a season, as the source gives it ("Season 6 (2015)")
//   decision   required  backed | passed | offer_declined | lost_out
//   terms      optional  the deal terms if public ("$200,000 for 20%")
//   reason     required  the reason the investor gave publicly, paraphrased in your own words (no long quotes)
//   outcome    optional  what happened later, if the source says
//   tags       required  separated by ";" or "|" (CSV) or an array (JSON); see TAGS below
//   source     required  the https URL of a page you read that supports the decision and the reason
//   also_source optional a second https URL
//
// Rows with no source URL are refused. Rows that fail any other check are refused with the reason.
// A row whose Shark already has a case for the same product is skipped, unless --replace is given.
// --dry-run reports what would be added and changes nothing.
// The checks match caseProblems() in src/lib/tank/sharkCases.ts (tests/tank-panel.cjs keeps them in step).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = path.join(ROOT, "config/tank/shark-cases.json");

export const SHARKS = { parks: "Lori Greiner", bucks: "Kevin O'Leary", sparks: null, snarks: "Mark Cuban" };
export const DECISIONS = ["backed", "passed", "offer_declined", "lost_out"];
export const TAGS = [
  "hardware", "gadget", "smart-home", "consumer-tech", "app-dependent", "subscription", "consumable", "camera", "microphone", "privacy", "sensor", "safety", "health-claim", "accuracy",
  "kitchen", "bathroom", "bedroom", "cleaning", "pets", "baby", "elderly", "retail-demo", "tv-shopping", "royalty", "licensing", "patent", "capital-heavy", "valuation", "e-commerce",
  "direct-to-consumer", "brand", "founder", "story", "mass-market", "problem-solver", "price", "margin", "manufacturing", "competition", "wearable", "lighting", "security", "battery",
  "food", "drink", "fitness", "beauty", "apparel", "toy", "outdoor", "software",
];
const isUrl = (v) => typeof v === "string" && /^https:\/\/[^\s/]+\.[^\s/]+\/?\S*$/.test(v);
const text = (v) => (v === undefined || v === null ? "" : String(v).trim());
export const slug = (t) => t.toLowerCase().replace(/[’'?]/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A small CSV reader: a header row, commas, double-quoted fields with "" for a quote. */
export function parseCsv(src) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((x) => x.trim())) rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, j) => [k, r[j] ?? ""])));
}

/** A row as a case, plus every problem with it. */
export function toCase(row) {
  const shark = text(row.shark).toLowerCase();
  const tags = (Array.isArray(row.tags) ? row.tags : text(row.tags).split(/[;|]/)).map((t) => text(t).toLowerCase()).filter(Boolean);
  const c = {
    id: `${shark}-${slug(text(row.product))}`,
    shark,
    investor: text(row.investor) || (SHARKS[shark] ?? ""),
    product: text(row.product),
    what: text(row.what),
    year: text(row.year),
    decision: text(row.decision).toLowerCase().replace(/[\s-]+/g, "_"),
    terms: text(row.terms),
    reason: text(row.reason),
    outcome: text(row.outcome),
    tags,
    source: text(row.source),
  };
  if (text(row.also_source)) c.also_source = text(row.also_source);
  const problems = [];
  if (!isUrl(c.source)) problems.push("no source URL (an https link to the page the case was read on)");
  if (!(shark in SHARKS)) problems.push(`unknown Shark "${shark}" (use ${Object.keys(SHARKS).join(", ")})`);
  for (const f of ["investor", "product", "year", "reason"]) if (!c[f]) problems.push(`missing ${f}`);
  if (!DECISIONS.includes(c.decision)) problems.push(`decision "${c.decision}" (use ${DECISIONS.join(", ")})`);
  if (!tags.length) problems.push("no tags");
  const unknown = tags.filter((t) => !TAGS.includes(t));
  if (unknown.length) problems.push(`unknown tags: ${unknown.join(", ")}`);
  if (c.also_source && !isUrl(c.also_source)) problems.push("second source is not an https URL");
  if (/["“”][^"“”]{40,}["“”]/.test(c.reason)) problems.push("the reason quotes at length; paraphrase it");
  return { case: c, problems };
}

/** Rows merged into a case book. Returns the new book and a report; never writes. */
export function mergeCases(book, rows, { replace = false } = {}) {
  const next = { ...book, cases: [...book.cases] };
  const report = { added: [], replaced: [], skipped: [], refused: [] };
  rows.forEach((row, k) => {
    const { case: c, problems } = toCase(row);
    const where = `row ${k + 1} (${c.product || "no product"})`;
    if (problems.length) return report.refused.push(`${where}: ${problems.join("; ")}`);
    const at = next.cases.findIndex((x) => x.id === c.id);
    if (at >= 0 && !replace) return report.skipped.push(`${where}: ${c.shark} already has ${c.id}`);
    if (at >= 0) {
      next.cases[at] = { ...c, ...(next.cases[at].graph_deal ? { graph_deal: next.cases[at].graph_deal } : {}) };
      report.replaced.push(c);
    } else {
      next.cases.push(c);
      report.added.push(c);
    }
  });
  return { book: next, report };
}

function main(argv) {
  const args = argv.filter((a) => !a.startsWith("--"));
  const dry = argv.includes("--dry-run");
  const replace = argv.includes("--replace");
  if (!args[0]) {
    console.error("Usage: node scripts/import-shark-cases.mjs <file.csv|file.json> [--dry-run] [--replace]");
    process.exit(2);
  }
  const file = path.resolve(args[0]);
  const src = fs.readFileSync(file, "utf8");
  const rows = file.endsWith(".json") ? JSON.parse(src) : parseCsv(src);
  if (!Array.isArray(rows)) throw new Error("A JSON file must hold an array of cases.");
  const book = JSON.parse(fs.readFileSync(BOOK, "utf8"));
  const { book: next, report } = mergeCases(book, rows, { replace });
  const line = (c) => `  + ${c.shark}: ${c.product} (${c.year}; ${c.decision}) ${c.source}`;
  console.log(`${rows.length} row${rows.length === 1 ? "" : "s"} read from ${path.relative(ROOT, file)}.`);
  if (report.added.length) console.log(`${dry ? "Would add" : "Added"} ${report.added.length}:\n${report.added.map(line).join("\n")}`);
  if (report.replaced.length) console.log(`${dry ? "Would replace" : "Replaced"} ${report.replaced.length}:\n${report.replaced.map(line).join("\n")}`);
  if (report.skipped.length) console.log(`Skipped ${report.skipped.length} already in the book (use --replace to overwrite):\n${report.skipped.map((x) => `  = ${x}`).join("\n")}`);
  if (report.refused.length) console.log(`Refused ${report.refused.length}:\n${report.refused.map((x) => `  x ${x}`).join("\n")}`);
  const per = Object.keys(SHARKS).map((s) => `${s} ${next.cases.filter((c) => c.shark === s).length}`).join(", ");
  if (dry) console.log(`Dry run: nothing written. The book would hold ${next.cases.length} cases (${per}).`);
  else if (report.added.length || report.replaced.length) {
    fs.writeFileSync(BOOK, JSON.stringify(next, null, 2) + "\n");
    console.log(`Wrote ${path.relative(ROOT, BOOK)}: ${next.cases.length} cases (${per}). Run npm test to check the book, then link new cases to rules where they apply.`);
  } else console.log("Nothing to write.");
  if (report.refused.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
