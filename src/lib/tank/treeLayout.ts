// The Idea Tree as pure data: who grew from whom, where each idea sits on the canvas, and what
// goes into the JSON export. No React, no DOM, no I/O, no randomness: safe on the server, in the
// browser and in tests (tests/tank-tree.cjs).
//
// The picture (DESIGN.md): the tree grows upwards from the seabed, like kelp. Seeds sit along the
// bottom, every branch rises above its parent, and a merged idea sits above and between the two
// ideas it blends.
import type { Driver, Idea, IdeaOp, IdeaSet, NoveltyPoint, Persona, ProviderId, Provocation, TankSession } from "./types";

// ---------- structure ----------

/** The least the tree needs to know about an idea, so "growing" placeholders and tests can use it too. */
export interface TreeItem {
  id: string;
  parents: string[];
  created_at: string;
}

export interface TreeGraph {
  /** Every idea in the tree, oldest first. Ideas made at the same moment keep the order they were given in. */
  order: string[];
  /** Parents that are in the tree themselves. An idea whose parents were never planted is a root. */
  parents: Record<string, string[]>;
  /** Every idea grown from this one (a merged idea is listed under both of its parents), oldest first. */
  children: Record<string, string[]>;
  roots: string[];
  /** 0 for a root, otherwise one more than its deepest parent. */
  depth: Record<string, number>;
  /** The parent an idea is drawn above: its deepest parent, and of two equally deep ones the one further left. */
  primary: Record<string, string | null>;
  /** The ideas drawn directly above this one, left to right. */
  kids: Record<string, string[]>;
  /** Reading position: an idea further left (or lower on the same stem) sorts first. */
  rank: Record<string, number>;
  /** For a merged idea: which way its other parent lies. */
  side: Record<string, "left" | "right" | undefined>;
  edges: { from: string; to: string }[];
}

type Key = number[];

function compareKeys(a: Key, b: Key): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}
const isPrefix = (a: Key, b: Key) => a.length < b.length && a.every((v, i) => v === b[i]);

function structure(items: readonly TreeItem[]): TreeGraph & { key: Record<string, Key> } {
  // Oldest first; ties keep the given order, so the result never depends on anything but the input.
  const seen = new Set<string>();
  const unique = items.filter((it) => !seen.has(it.id) && !!seen.add(it.id));
  const position = new Map(unique.map((it, i) => [it.id, i]));
  const sorted = [...unique].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : position.get(a.id)! - position.get(b.id)!));
  const order = sorted.map((it) => it.id);
  const age = new Map(order.map((id, i) => [id, i]));

  const parents: Record<string, string[]> = {};
  for (const it of sorted) parents[it.id] = [...new Set(it.parents)].filter((p) => p !== it.id && position.has(p));

  // Depth, level by level. Real data cannot loop (a parent always exists before its child), but a
  // damaged file must not hang the page: if no idea is ready, the oldest one left is cut loose.
  const depth: Record<string, number> = {};
  let left = order;
  while (left.length) {
    const ready = left.filter((id) => parents[id].every((p) => p in depth));
    if (!ready.length) {
      parents[left[0]] = parents[left[0]].filter((p) => p in depth);
      continue;
    }
    for (const id of ready) depth[id] = parents[id].length ? 1 + Math.max(...parents[id].map((p) => depth[p])) : 0;
    left = left.filter((id) => !(id in depth));
  }

  const children: Record<string, string[]> = Object.fromEntries(order.map((id) => [id, []]));
  const edges: { from: string; to: string }[] = [];
  for (const id of order)
    for (const p of parents[id]) {
      children[p].push(id);
      edges.push({ from: p, to: id });
    }

  // Who sits above whom, one level at a time. Branches of one idea run left to right, oldest
  // first. A merged idea sits on the side of its stem that faces its other parent.
  const roots = order.filter((id) => depth[id] === 0);
  const key: Record<string, Key> = {};
  const primary: Record<string, string | null> = {};
  const kids: Record<string, string[]> = Object.fromEntries(order.map((id) => [id, []]));
  const side: Record<string, "left" | "right" | undefined> = {};
  roots.forEach((id, i) => {
    key[id] = [i];
    primary[id] = null;
  });
  const maxDepth = Math.max(0, ...order.map((id) => depth[id]));
  for (let d = 1; d <= maxDepth; d++) {
    const level = order.filter((id) => depth[id] === d);
    const families = new Map<string, string[]>();
    for (const id of level) {
      const deepest = parents[id].filter((p) => depth[p] === d - 1).sort((a, b) => compareKeys(key[a], key[b]));
      primary[id] = deepest[0];
      families.set(deepest[0], [...(families.get(deepest[0]) ?? []), id]);
    }
    for (const [parent, family] of families) {
      const other = (id: string) => parents[id].filter((p) => p !== parent).sort((a, b) => compareKeys(key[a], key[b]))[0];
      for (const id of family) {
        const o = other(id);
        if (o) side[id] = isPrefix(key[o], key[parent]) || compareKeys(key[o], key[parent]) > 0 ? "right" : "left";
      }
      const group = (id: string) => (side[id] === "left" ? 0 : side[id] === "right" ? 2 : 1);
      family.sort((a, b) => {
        if (group(a) !== group(b)) return group(a) - group(b);
        if (side[a]) {
          const byOther = compareKeys(key[other(a)], key[other(b)]);
          if (byOther) return byOther;
        }
        return age.get(a)! - age.get(b)!;
      });
      kids[parent] = family;
      family.forEach((id, i) => (key[id] = [...key[parent], i]));
    }
  }
  const reading = [...order].sort((a, b) => compareKeys(key[a], key[b]));
  const rank = Object.fromEntries(reading.map((id, i) => [id, i]));
  return { order, parents, children, roots, depth, primary, kids, rank, side, edges, key };
}

/** Who grew from whom, among the ideas given (pass the planted ideas). */
export function treeGraph(items: readonly TreeItem[]): TreeGraph {
  const { key: _key, ...graph } = structure(items);
  void _key;
  return graph;
}

// ---------- layout ----------

export interface LayoutOptions {
  /** Size of the box each idea occupies. */
  nodeW: number;
  nodeH: number;
  /** Least space between two boxes on the same row. */
  gapX: number;
  /** Space between two rows: room for the branch and its label. */
  gapY: number;
  /** Clear space kept around a long branch where it passes a row on its way up to a merge. */
  laneGap: number;
  padX: number;
  padTop: number;
  /** Space under the seeds: the seabed. */
  padBottom: number;
  /** How far a branch bends sideways, in pixels. */
  sway: number;
}

export const DEFAULT_LAYOUT: LayoutOptions = { nodeW: 148, nodeH: 116, gapX: 28, gapY: 96, laneGap: 24, padX: 48, padTop: 40, padBottom: 72, sway: 12 };

export interface LayoutNode {
  id: string;
  /** Top-left corner of the idea's box. */
  x: number;
  y: number;
  /** Horizontal centre of the box. */
  cx: number;
  depth: number;
  root: boolean;
  parents: string[];
  children: string[];
  /** Reading position (see TreeGraph.rank). */
  rank: number;
}

export interface LayoutEdge {
  id: string;
  from: string;
  to: string;
  /** SVG path from the top of the parent to the foot of the child: smooth cubic curves that sway like kelp. */
  d: string;
  /** Where the path starts and ends, for gradients. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** True when the branch climbs past one or more rows on its way to a merge. */
  long: boolean;
}

export interface TreeLayout {
  nodes: LayoutNode[];
  byId: Record<string, LayoutNode>;
  edges: LayoutEdge[];
  width: number;
  height: number;
  /** Number of rows. */
  rows: number;
  /** The y of the seabed: the foot of the seed row. */
  floorY: number;
  options: LayoutOptions;
}

/** One box in the layout: an idea, or a spacer that keeps a lane clear for a long branch. */
interface Cell {
  id: string;
  kind: "idea" | "lane" | "reserve"; // reserve = keeps a merged idea between its parents; nothing is drawn there
  depth: number;
  half: number; // half the width it needs, including half the gap to its neighbour
  kids: Cell[];
  x: number; // relative to its parent while placing, absolute afterwards
  lo: number[]; // outline of its whole subtree, one entry per row starting at its own
  hi: number[];
  up: Cell | null;
  target?: string; // lane and reserve cells: the merged idea they lead to
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Small deterministic number from a string, 0..1 (FNV-1a). Gives each branch its own sway. */
function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

/** Tidy-tree placement: each cell's kids go side by side, as close as their whole subtrees allow. */
function place(c: Cell): void {
  for (const k of c.kids) place(k);
  c.lo = [-c.half];
  c.hi = [c.half];
  const n = c.kids.length;
  if (!n) return;

  const offs: number[] = [];
  const fits = (i: number, lo: number[], hi: number[]) => {
    // The range of offsets kid i can take without touching the outlines on either side.
    const k = c.kids[i];
    let min = -Infinity;
    let max = Infinity;
    for (let d = 0; d < k.lo.length; d++) {
      if (hi[d] !== undefined) min = Math.max(min, hi[d] - k.lo[d]);
      if (lo[d] !== undefined) max = Math.min(max, lo[d] - k.hi[d]);
    }
    return { min, max };
  };
  const outline = (from: number, to: number) => {
    const lo: number[] = [];
    const hi: number[] = [];
    for (let i = from; i < to; i++) {
      const k = c.kids[i];
      for (let d = 0; d < k.lo.length; d++) {
        lo[d] = lo[d] === undefined ? k.lo[d] + offs[i] : Math.min(lo[d], k.lo[d] + offs[i]);
        hi[d] = hi[d] === undefined ? k.hi[d] + offs[i] : Math.max(hi[d], k.hi[d] + offs[i]);
      }
    }
    return { lo, hi };
  };

  for (let i = 0; i < n; i++) offs.push(i === 0 ? 0 : fits(i, [], outline(0, i).hi).min);
  // A small branch between two big ones should sit in the middle of the gap, not hug its left neighbour.
  for (let i = n - 2; i >= 1; i--) {
    const { min, max } = fits(i, outline(i + 1, n).lo, outline(0, i).hi);
    offs[i] = Math.max(min, Math.min(max, (offs[i - 1] + offs[i + 1]) / 2));
  }

  // A parent stands under the middle of its real branches; lanes hang to one side.
  const real = c.kids.map((k, i) => (k.kind === "idea" ? i : -1)).filter((i) => i >= 0);
  const mid = real.length ? (offs[real[0]] + offs[real[real.length - 1]]) / 2 : (offs[0] + offs[n - 1]) / 2;
  c.kids.forEach((k, i) => (k.x = offs[i] - mid));
  const all = outline(0, n);
  for (let d = 0; d < all.lo.length; d++) {
    c.lo.push(all.lo[d] - mid);
    c.hi.push(all.hi[d] - mid);
  }
}

/**
 * Where every idea sits, and the path of every branch.
 * Pass the planted ideas. Pruning never moves anything: the layout does not look at it.
 */
export function layoutTree(items: readonly TreeItem[], options: Partial<LayoutOptions> = {}): TreeLayout {
  const o: LayoutOptions = { ...DEFAULT_LAYOUT, ...options };
  const g = structure(items);
  const rows = g.order.length ? Math.max(...g.order.map((id) => g.depth[id])) + 1 : 0;
  const rowTop = (depth: number) => o.padTop + (rows - 1 - depth) * (o.nodeH + o.gapY);
  const height = o.padTop + Math.max(rows, 1) * o.nodeH + Math.max(rows - 1, 0) * o.gapY + o.padBottom;
  const floorY = rowTop(0) + o.nodeH;
  if (!g.order.length) return { nodes: [], byId: {}, edges: [], width: o.padX * 2, height, rows: 0, floorY, options: o };

  // ---- cells: one per idea, in the order worked out by structure() ----
  const cell: Record<string, Cell> = {};
  const make = (id: string, kind: Cell["kind"], depth: number, target?: string): Cell => ({ id, kind, depth, half: kind === "idea" ? (o.nodeW + o.gapX) / 2 : o.laneGap / 2, kids: [], x: 0, lo: [], hi: [], up: null, target });
  for (const id of g.order) cell[id] = make(id, "idea", g.depth[id]);
  const adopt = (parent: Cell, kid: Cell, at = parent.kids.length) => {
    parent.kids.splice(at, 0, kid);
    kid.up = parent;
  };
  const top = make("", "reserve", -1);
  for (const id of g.roots) adopt(top, cell[id]);
  for (const id of g.order) for (const kid of g.kids[id]) adopt(cell[id], cell[kid]);

  // ---- lanes: a merged idea's other parent keeps a clear column up to the merge ----
  // The column carries the long branch past the rows in between, and its top cell (level with the
  // merged idea) keeps the merge on the near side of that parent, so it ends up between the two.
  const laneTop: Record<string, Cell | null> = {}; // "from>to" -> the highest lane cell the branch climbs through
  const lanes: { from: string; to: string; cells: Cell[] }[] = [];
  for (const id of g.order) {
    for (const from of g.parents[id]) {
      if (from === g.primary[id]) continue;
      const cells: Cell[] = [];
      for (let d = g.depth[from] + 1; d <= g.depth[id]; d++) cells.push(make(`${from}>${id}@${d}`, d === g.depth[id] ? "reserve" : "lane", d, id));
      cells.forEach((c, i) => i > 0 && adopt(cells[i - 1], c));
      lanes.push({ from, to: id, cells });
      laneTop[`${from}>${id}`] = cells.length > 1 ? cells[cells.length - 2] : null;
    }
  }
  // Attach each lane to its parent on the side that faces the merge. Furthest targets go outermost.
  lanes.sort((a, b) => compareKeys(g.key[a.to], g.key[b.to]));
  for (const lane of lanes) {
    const parent = cell[lane.from];
    const through = parent.kids.findIndex((k) => k.kind === "idea" && (k.id === lane.to || isPrefix(g.key[k.id], g.key[lane.to])));
    if (through >= 0) {
      // The merge grows out of this parent's own branch: the lane runs up beside that branch.
      let at = through + 1;
      while (at < parent.kids.length && parent.kids[at].kind !== "idea") at++;
      adopt(parent, lane.cells[0], at);
    } else if (compareKeys(g.key[lane.to], g.key[lane.from]) < 0) {
      // The merge is to the left: outermost on the left, after any lane whose target is further left.
      let at = 0;
      while (at < parent.kids.length && parent.kids[at].kind !== "idea" && compareKeys(g.key[parent.kids[at].target!], g.key[lane.to]) < 0) at++;
      adopt(parent, lane.cells[0], at);
    } else adopt(parent, lane.cells[0]);
  }

  place(top);
  const settle = (c: Cell, x: number) => {
    c.x = x;
    for (const k of c.kids) settle(k, x + k.x);
  };
  settle(top, 0);

  // ---- slide each merged idea towards the middle of its parents, as far as there is room ----
  const all: Cell[] = [];
  const collect = (c: Cell) => {
    if (c !== top) all.push(c);
    c.kids.forEach(collect);
  };
  collect(top);
  const merges = g.order.filter((id) => g.parents[id].length > 1).sort((a, b) => g.depth[a] - g.depth[b] || compareKeys(g.key[a], g.key[b]));
  for (const id of merges) {
    const anchors = g.parents[id].map((p) => (p === g.primary[id] ? cell[p].x : (laneTop[`${p}>${id}`]?.x ?? cell[p].x)));
    const want = anchors.reduce((t, x) => t + x, 0) / anchors.length - cell[id].x;
    if (Math.abs(want) < 0.5) continue;
    const mine = new Set<Cell>();
    const gather = (c: Cell) => {
      mine.add(c);
      c.kids.forEach(gather);
    };
    gather(cell[id]);
    let room = Math.abs(want);
    for (const c of mine) {
      for (const other of all) {
        if (other.depth !== c.depth || mine.has(other) || (other.kind === "reserve" && other.target === id)) continue;
        const gap = want > 0 ? other.x - other.half - (c.x + c.half) : c.x - c.half - (other.x + other.half);
        if (gap > -0.01) room = Math.min(room, Math.max(0, gap));
      }
    }
    if (room > 0.01) for (const c of mine) c.x += Math.sign(want) * room;
  }

  // ---- final coordinates ----
  const drawn = all.filter((c) => c.kind !== "reserve");
  const minLeft = Math.min(...drawn.map((c) => c.x - (c.kind === "idea" ? o.nodeW / 2 : 0)));
  const maxRight = Math.max(...drawn.map((c) => c.x + (c.kind === "idea" ? o.nodeW / 2 : 0)));
  const shift = o.padX - minLeft;
  const width = round(maxRight - minLeft + o.padX * 2);

  const nodes: LayoutNode[] = g.order.map((id) => {
    const cx = round(cell[id].x + shift);
    return { id, x: round(cx - o.nodeW / 2), y: rowTop(g.depth[id]), cx, depth: g.depth[id], root: g.depth[id] === 0, parents: g.parents[id], children: g.children[id], rank: g.rank[id] };
  });
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  // ---- branches ----
  // Each branch leaves the top of its parent and arrives at the foot of its child. Branches of
  // one parent leave side by side, and the two branches of a merge arrive side by side.
  const firstStop = (from: string, to: string) => (g.primary[to] === from ? byId[to].cx : ((lanes.find((l) => l.from === from && l.to === to)?.cells[0].x ?? cell[to].x) + shift));
  const lastStop = (from: string, to: string) => (laneTop[`${from}>${to}`] ? laneTop[`${from}>${to}`]!.x + shift : byId[from].cx);
  const edges: LayoutEdge[] = [];
  for (const { from, to } of g.edges) {
    const a = byId[from];
    const b = byId[to];
    const leaving = [...g.children[from]].sort((p, q) => firstStop(from, p) - firstStop(from, q) || g.rank[p] - g.rank[q]);
    const arriving = [...g.parents[to]].sort((p, q) => lastStop(p, to) - lastStop(q, to) || g.rank[p] - g.rank[q]);
    const spread = (i: number, n: number, step: number) => (n > 1 ? (i - (n - 1) / 2) * Math.min(step, (o.nodeW * 0.36) / (n - 1)) : 0);
    const x0 = round(a.cx + spread(leaving.indexOf(to), leaving.length, 12));
    const y0 = a.y;
    const x1 = round(b.cx + spread(arriving.indexOf(from), arriving.length, 12));
    const y1 = b.y + o.nodeH;

    const u = hash01(`${from}>${to}`);
    const bend = o.sway * (0.55 + 0.45 * u) * (hash01(`${to}<${from}`) < 0.5 ? -1 : 1);
    // One rise across the gap between two rows. s0 and s1 bend the stem at its foot and its tip.
    const rise = (ax: number, ay: number, bx: number, by: number, s0: number, s1: number) => {
      const lift = (ay - by) * 0.5;
      return `C${round(ax + s0)} ${round(ay - lift)} ${round(bx + s1)} ${round(by + lift)} ${round(bx)} ${round(by)}`;
    };
    const lane = laneTop[`${from}>${to}`];
    let d = `M${x0} ${y0}`;
    if (!lane) d += rise(x0, y0, x1, y1, bend, -bend);
    else {
      const lx = round(lane.x + shift);
      const foot = y0 - o.gapY; // the foot of the first row the lane passes
      const tip = rowTop(lane.depth); // the top of the last row it passes
      const bow = Math.min(o.laneGap / 4, o.sway / 2) * Math.sign(bend);
      const half = (foot - tip) / 2;
      d += rise(x0, y0, lx, foot, bend, 0);
      d += `C${lx} ${round(foot - half / 2)} ${round(lx + bow)} ${round(foot - half / 2)} ${round(lx + bow)} ${round(foot - half)}`;
      d += `C${round(lx + bow)} ${round(tip + half / 2)} ${lx} ${round(tip + half / 2)} ${lx} ${round(tip)}`;
      d += rise(lx, tip, x1, y1, 0, -bend);
    }
    edges.push({ id: `${from}>${to}`, from, to, d, x0, y0, x1, y1, long: !!lane });
  }

  return { nodes, byId, edges, width, height, rows, floorY, options: o };
}

// ---------- reading the tree ----------

type Flags = Pick<Idea, "id" | "parents" | "created_at" | "pruned">;

/**
 * Ideas on a closed branch: pruned themselves, or grown only from closed ideas.
 * A merged idea stays open while either of its parents is open.
 */
export function closedIdeas(ideas: readonly Flags[]): Set<string> {
  const g = treeGraph(ideas);
  const byId = new Map(ideas.map((i) => [i.id, i]));
  const closed = new Set<string>();
  for (const id of [...g.order].sort((a, b) => g.depth[a] - g.depth[b])) {
    if (byId.get(id)!.pruned || (g.parents[id].length > 0 && g.parents[id].every((p) => closed.has(p)))) closed.add(id);
  }
  return closed;
}

/** The pruned ideas that keep this idea's branch closed: itself and any pruned idea below it. */
export function prunedBelow(ideas: readonly Flags[], id: string): string[] {
  const g = treeGraph(ideas);
  const byId = new Map(ideas.map((i) => [i.id, i]));
  const found = new Set<string>();
  const walk = (at: string) => {
    if (byId.get(at)?.pruned) found.add(at);
    for (const p of g.parents[at] ?? []) walk(p);
  };
  walk(id);
  return g.order.filter((x) => found.has(x));
}

export interface TreeStats {
  total: number;
  seeds: number;
  grown: number;
  merges: number;
  pruned: number;
  shortlisted: number;
  rows: number;
  /** How many ideas in the tree each kind of driver produced. */
  byDriver: Record<Driver, number>;
}

export function treeStats(ideas: readonly Pick<Idea, "id" | "parents" | "created_at" | "driver" | "pruned" | "shortlisted">[]): TreeStats {
  const g = treeGraph(ideas);
  const byDriver: Record<Driver, number> = { human: 0, model: 0, rulebreak: 0 };
  for (const i of ideas) byDriver[i.driver]++;
  return {
    total: ideas.length,
    seeds: g.roots.length,
    grown: ideas.length - g.roots.length,
    merges: g.order.filter((id) => g.parents[id].length > 1).length,
    pruned: ideas.filter((i) => i.pruned).length,
    shortlisted: ideas.filter((i) => i.shortlisted).length,
    rows: g.order.length ? Math.max(...g.order.map((id) => g.depth[id])) + 1 : 0,
    byDriver,
  };
}

export interface OutlineItem {
  id: string;
  depth: number;
  /** For a merged idea: the other ideas it was blended from. It is listed under the first one only. */
  blendedWith: string[];
  /** Merged ideas that grew from this one but are listed under their other parent. */
  blendedInto: string[];
  children: OutlineItem[];
}

/** The tree as a nested list, for the text alternative: seeds first, each idea's branches under it. */
export function treeOutline(items: readonly TreeItem[]): OutlineItem[] {
  const g = treeGraph(items);
  const item = (id: string): OutlineItem => ({
    id,
    depth: g.depth[id],
    blendedWith: g.parents[id].filter((p) => p !== g.primary[id]),
    blendedInto: g.children[id].filter((c) => g.primary[c] !== id),
    children: g.kids[id].map(item),
  });
  return g.roots.map(item);
}

// ---------- the JSON export ----------

export interface TreeExportNode {
  id: string;
  name: string;
  pitch: string;
  description: string;
  materials: string[];
  dimensions: Idea["dimensions"];
  form: string;
  analogy: string | null;
  set: IdeaSet;
  planted: boolean;
  seed: boolean;
  pruned: boolean;
  shortlisted: boolean;
  /** Row in the tree: 0 for a seed. */
  depth: number;
  driver: Driver;
  op: IdeaOp;
  provider: ProviderId;
  model: string;
  demo: boolean;
  parents: string[];
  instruction: string | null;
  card: Provocation | null;
  change: string | null;
  created_at: string;
  novelty: NoveltyPoint | null;
}

export interface TreeExport {
  exported_at: string;
  session_id: string;
  brief: { challenge: string | null; provocation: Provocation | null; persona: Persona | null };
  nodes: TreeExportNode[];
  /** One per branch line: from the parent to the idea grown from it, and who drove that step. */
  edges: { from: string; to: string; driver: Driver }[];
}

/** The whole tree as data: how the idea evolved, who drove each step, and how novel each idea measured. */
export function buildTreeExport(session: TankSession, exportedAt: string): TreeExport {
  const planted = session.ideas.filter((i) => i.planted);
  const g = treeGraph(planted);
  const byId = new Map(planted.map((i) => [i.id, i]));
  const reading = [...g.order].sort((a, b) => g.depth[a] - g.depth[b] || g.rank[a] - g.rank[b]);
  return {
    exported_at: exportedAt,
    session_id: session.id,
    brief: { challenge: session.brief?.challenge ?? null, provocation: session.brief?.provocation ?? null, persona: session.brief?.persona ?? null },
    nodes: reading.map((id) => {
      const i = byId.get(id)!;
      return {
        id: i.id,
        name: i.name,
        pitch: i.pitch,
        description: i.description,
        materials: [...i.materials],
        dimensions: { ...i.dimensions },
        form: i.form,
        analogy: i.analogy,
        set: i.set,
        planted: i.planted,
        seed: i.seed,
        pruned: i.pruned,
        shortlisted: i.shortlisted,
        depth: g.depth[id],
        driver: i.driver,
        op: i.op,
        provider: i.provider,
        model: i.model,
        demo: i.demo,
        parents: [...i.parents],
        instruction: i.instruction,
        card: i.card ? { ...i.card } : null,
        change: i.change,
        created_at: i.created_at,
        novelty: session.novelty?.points[i.id] ? { ...session.novelty.points[i.id] } : null,
      };
    }),
    edges: reading.flatMap((id) => g.parents[id].map((from) => ({ from, to: id, driver: byId.get(id)!.driver }))),
  };
}
