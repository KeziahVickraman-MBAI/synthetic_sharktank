// Divergence and novelty maths (documentation/BUILD.md section 5.6).
// Pure: no I/O and no server-only imports, so the same code runs in the route handler,
// in the browser and in the unit tests (tests/tank-novelty.cjs).
//
// The yardstick is the BASELINE set: what the models say when asked plainly.
//   dist            cosine distance of an idea from the centre (mean vector) of the baseline ideas
//   baseline_radius mean dist of the baseline ideas: how far a typical "obvious" idea sits from that centre
//   index           clamp(round(100 * (dist / baseline_radius - 0.5) / 2.5), 0, 100)
//                   so a typical baseline idea scores 20 and an idea three times further out scores 100
//   diversity       mean pairwise cosine distance inside a set
//   uplift          platform diversity / baseline diversity
//   rarity          mean distance to the 3 nearest neighbours among all ideas; rank 1 = rarest
import { PROVIDER_IDS, type ChatComparison, type Idea, type NoveltyPoint, type NoveltyState, type ProviderId, type SetStats } from "./types";

export type Vec = readonly number[];
/** The only facts about an idea the maths needs. */
export type NoveltyIdea = Pick<Idea, "id" | "set" | "op" | "provider">;

/** The name reported as `engine` when the Python embedding service is off. */
export const LEXICAL_ENGINE = "lexical (fallback)";
export const LEXICAL_DIM = 512;
/** Rarity looks at this many nearest neighbours (fewer when there are fewer ideas). */
export const RARITY_NEIGHBOURS = 3;

/** Two ideas written by different models, and how far apart they are. */
export interface NoveltyPair {
  a: string; // idea id
  b: string; // idea id
  dist: number; // cosine distance between the two ideas
}

/**
 * What computeNovelty returns: the shared NoveltyState plus three optional extras that the
 * Divergence screen uses to NAME where the models agree. Vectors never leave the server, so
 * the names of the closest ideas have to be worked out here.
 */
export interface NoveltyDetail extends NoveltyState {
  /** The closest pairs of ideas written by different models, closest first (at most 12). */
  closest_pairs?: NoveltyPair[];
  /** By idea id: the closest idea written by a different model (null when there is no other model). */
  nearest_other?: Record<string, string | null>;
  /** The tightest group with one idea from each of the three models; `spread` is its largest pairwise distance. */
  closest_trio?: { ids: string[]; spread: number } | null;
}

const ZERO = 1e-12; // distances and lengths below this are treated as exactly zero
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round4 = (v: number) => Math.round(v * 1e4) / 1e4;
const mean = (values: readonly number[]) => (values.length ? values.reduce((t, v) => t + v, 0) / values.length : 0);

// ---------- vectors ----------

export function dot(a: Vec, b: Vec): number {
  const n = Math.min(a.length, b.length);
  let t = 0;
  for (let i = 0; i < n; i++) t += a[i] * b[i];
  return t;
}

export const norm = (a: Vec) => Math.sqrt(dot(a, a));

/**
 * Cosine distance: 0 = pointing the same way, 1 = nothing in common, 2 = opposite.
 * A vector of zeros has no direction: two of them are 0 apart, and one is 1 away from anything else.
 */
export function cosineDistance(a: Vec, b: Vec): number {
  const na = norm(a);
  const nb = norm(b);
  if (!(na > ZERO) && !(nb > ZERO)) return 0;
  if (!(na > ZERO) || !(nb > ZERO)) return 1;
  const d = 1 - dot(a, b) / (na * nb);
  return d < ZERO ? 0 : Math.min(2, d); // rounding can leave identical vectors a hair apart
}

/** The mean vector, or null for an empty list. */
export function centroid(vectors: readonly Vec[]): number[] | null {
  if (!vectors.length) return null;
  const dim = Math.max(...vectors.map((v) => v.length));
  const out = new Array<number>(dim).fill(0);
  for (const v of vectors) for (let i = 0; i < v.length; i++) out[i] += v[i];
  for (let i = 0; i < dim; i++) out[i] /= vectors.length;
  return out;
}

/** Diversity of a set: the mean cosine distance over every pair. 0 when there are fewer than two. */
export function meanPairwiseDistance(vectors: readonly Vec[]): number {
  let total = 0;
  let pairs = 0;
  for (let i = 0; i < vectors.length; i++)
    for (let j = i + 1; j < vectors.length; j++) {
      total += cosineDistance(vectors[i], vectors[j]);
      pairs++;
    }
  return pairs ? total / pairs : 0;
}

/** Finite numbers only, scaled to unit length (a vector of zeros stays as it is). */
function unit(v: Vec): number[] {
  const clean = v.map((x) => (Number.isFinite(x) ? x : 0));
  const len = norm(clean);
  return len > ZERO ? clean.map((x) => x / len) : clean.map(() => 0);
}

// ---------- the index ----------

/**
 * The 0-100 novelty index. A typical baseline idea (dist = baseline_radius) scores 20; three times
 * further out scores 100. When the baseline ideas are all identical (radius 0) there is no
 * yardstick: an idea at the centre scores 0 and anything else scores 100.
 */
export function noveltyIndex(dist: number, baselineRadius: number): number {
  if (!(baselineRadius > ZERO)) return dist > ZERO ? 100 : 0;
  return clamp(Math.round((100 * (dist / baselineRadius - 0.5)) / 2.5), 0, 100);
}

/** The inverse of the index: how many typical baseline distances out an idea with this index sits (20 -> 1, 60 -> 2, 100 -> 3). */
export const ratioForIndex = (index: number) => 0.5 + (2.5 * index) / 100;

// ---------- the 2D map: principal component analysis ----------

/**
 * All eigenvalues and eigenvectors of a symmetric matrix, by cyclic Jacobi rotations.
 * Exact to rounding error and has no tuning; costs about 4 n^3 per sweep, so it is used for small matrices.
 * `vectors[k]` is the unit eigenvector of `values[k]`; largest eigenvalue first.
 */
export function jacobiEigen(matrix: readonly (readonly number[])[]): { values: number[]; vectors: number[][] } {
  const n = matrix.length;
  const a = matrix.map((row) => [...row]);
  const v: number[][] = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0))); // columns become the eigenvectors
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    let all = 0;
    for (let p = 0; p < n; p++)
      for (let q = 0; q < n; q++) {
        all += a[p][q] * a[p][q];
        if (p !== q) off += a[p][q] * a[p][q];
      }
    if (!(off > 1e-26 * all)) break;
    for (let p = 0; p < n - 1; p++)
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q];
        if (apq === 0) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * apq);
        const t = (theta < 0 ? -1 : 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k][p];
          const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
  }
  const order = a.map((_, i) => i).sort((i, j) => a[j][j] - a[i][i] || i - j);
  return { values: order.map((i) => a[i][i]), vectors: order.map((i) => v.map((row) => row[i])) };
}

/**
 * The top `k` eigenpairs of a symmetric matrix with no negative eigenvalues, by power iteration
 * with deflation: about n^2 per step, so it stays fast for a few hundred ideas. The start vector
 * is fixed, so the same matrix always gives the same answer. When two eigenvalues are nearly
 * equal the vectors are a blend of the two, which is an equally good picture for a map.
 */
export function powerEigen(matrix: readonly (readonly number[])[], k: number, steps = 600): { values: number[]; vectors: number[][] } {
  const n = matrix.length;
  const values: number[] = [];
  const vectors: number[][] = [];
  const deflate = (w: number[]) => {
    for (const u of vectors) {
      const along = dot(w, u);
      for (let i = 0; i < n; i++) w[i] -= along * u[i];
    }
  };
  for (let c = 0; c < Math.min(k, n); c++) {
    // A fixed, uneven start: never constant (a constant vector is lost when the data are centred).
    let v = Array.from({ length: n }, (_, i) => {
      const s = Math.sin((i + 1) * 12.9898 + (c + 1) * 78.233) * 43758.5453;
      return s - Math.floor(s) - 0.5;
    });
    deflate(v);
    let len = norm(v);
    if (!(len > ZERO)) {
      values.push(0);
      vectors.push(new Array<number>(n).fill(0));
      continue;
    }
    v = v.map((x) => x / len);
    let lambda = 0;
    for (let step = 0; step < steps; step++) {
      const w = matrix.map((row) => dot(row, v));
      deflate(w);
      len = norm(w);
      if (!(len > ZERO)) {
        lambda = 0; // nothing left in this direction
        break;
      }
      let moved = 0;
      for (let i = 0; i < n; i++) {
        w[i] /= len;
        moved = Math.max(moved, Math.abs(w[i] - v[i]));
      }
      v = w;
      lambda = len;
      if (moved < 1e-11) break;
    }
    values.push(lambda);
    vectors.push(v);
  }
  return { values, vectors };
}

/** Up to this many ideas the map is solved exactly (Jacobi); above it, by power iteration. */
export const PCA_EXACT_UP_TO = 64;

/**
 * Principal component analysis from the matrix of dot products between the (already centred)
 * rows: `gram[i][j] = (v_i - mean) . (v_j - mean)`. Returns each row's position along the top two
 * components, unscaled and with arbitrary signs. Rows that are all the same give all zeros.
 */
export function pcaFromGram(gram: readonly (readonly number[])[], method: "auto" | "jacobi" | "power" = "auto"): { x: number[]; y: number[]; values: [number, number] } {
  const n = gram.length;
  const zeros = () => new Array<number>(n).fill(0);
  let trace = 0;
  for (let i = 0; i < n; i++) trace += gram[i][i];
  if (n < 2 || !(trace > ZERO)) return { x: zeros(), y: zeros(), values: [0, 0] };
  const useJacobi = method === "jacobi" || (method === "auto" && n <= PCA_EXACT_UP_TO);
  const { values, vectors } = useJacobi ? jacobiEigen(gram) : powerEigen(gram, 2);
  const axis = (k: number) => {
    const lambda = values[k] ?? 0;
    if (!(lambda > 1e-10 * trace)) return { lambda: 0, coords: zeros() }; // a direction with no spread in it
    const scale = Math.sqrt(lambda);
    return { lambda, coords: vectors[k].map((u) => u * scale) };
  };
  const first = axis(0);
  const second = axis(1);
  return { x: first.coords, y: second.coords, values: [first.lambda, second.lambda] };
}

/** Dot products between rows after centring on the overall mean, from the plain dot products (double centring). */
function centredGram(dots: readonly (readonly number[])[]): number[][] {
  const rowMean = dots.map((row) => mean(row));
  const grand = mean(rowMean);
  return dots.map((row, i) => row.map((d, j) => d - rowMean[i] - rowMean[j] + grand));
}

/**
 * Which way an axis should point so the picture never mirrors between runs. `lead` is the
 * preferred rule (a difference that should come out positive); when it is too small to trust
 * the axis is turned so its long tail is positive, and failing that its first non-zero value.
 */
function axisSign(coords: readonly number[], lead: number): 1 | -1 {
  const size = Math.max(...coords.map(Math.abs), 0);
  if (!(size > ZERO)) return 1;
  if (Math.abs(lead) > 1e-9 * size) return lead > 0 ? 1 : -1;
  const m = mean(coords);
  const skew = coords.reduce((t, c) => t + (c - m) ** 3, 0);
  if (Math.abs(skew) > 1e-9 * size ** 3) return skew > 0 ? 1 : -1;
  const firstNonZero = coords.find((c) => Math.abs(c) > 1e-9 * size) ?? 1;
  return firstNonZero > 0 ? 1 : -1;
}

/**
 * The 2D map: PCA of the vectors (centred on the overall mean, top two components), scaled to
 * fit -1..1 keeping the aspect ratio, and turned so the baseline ideas sit to the left of and
 * below the other ideas. `isBaseline[i]` says whether row i is a baseline idea.
 */
export function mapPositions(vectors: readonly Vec[], isBaseline: readonly boolean[], method: "auto" | "jacobi" | "power" = "auto"): { x: number; y: number }[] {
  const dots = vectors.map((a) => vectors.map((b) => dot(a, b)));
  return layoutFromDots(dots, isBaseline, method);
}

function layoutFromDots(dots: readonly (readonly number[])[], isBaseline: readonly boolean[], method: "auto" | "jacobi" | "power" = "auto"): { x: number; y: number }[] {
  const { x, y } = pcaFromGram(centredGram(dots), method);
  const lead = (coords: number[]) => {
    const base = coords.filter((_, i) => isBaseline[i]);
    const rest = coords.filter((_, i) => !isBaseline[i]);
    return base.length && rest.length ? mean(rest) - mean(base) : 0;
  };
  const sx = axisSign(x, lead(x));
  const sy = axisSign(y, lead(y));
  const size = Math.max(...x.map(Math.abs), ...y.map(Math.abs), 0);
  const scale = size > ZERO ? 1 / size : 0;
  return x.map((_, i) => ({ x: round4(x[i] * sx * scale) + 0, y: round4(y[i] * sy * scale) + 0 })); // "+ 0" turns -0 into 0
}

// ---------- the measurement ----------

/**
 * Measure every idea that has a vector against the baseline set. Returns null when there is no
 * baseline idea to measure against: novelty cannot be measured without the yardstick.
 * `vectors` is keyed by idea id; ideas without a vector are left out.
 */
export function computeNovelty(ideas: readonly NoveltyIdea[], vectors: Readonly<Record<string, Vec | undefined>>, engine: string, at: string = new Date().toISOString()): NoveltyDetail | null {
  const used = ideas.filter((i) => Array.isArray(vectors[i.id]));
  const n = used.length;
  const vecs = used.map((i) => unit(vectors[i.id] as Vec));
  const all = used.map((_, i) => i);
  const baseline = all.filter((i) => used[i].set === "baseline");
  const platform = all.filter((i) => used[i].set === "platform" && used[i].op === "generate");
  const tree = all.filter((i) => used[i].op !== "generate");
  if (!baseline.length) return null;

  // Every pairwise dot product once; the distances and the map both come from it.
  const dots = vecs.map((a) => vecs.map((b) => dot(a, b)));
  const lengths = vecs.map((v) => norm(v));
  const pair = (i: number, j: number) => {
    if (i === j) return 0;
    const zi = !(lengths[i] > ZERO);
    const zj = !(lengths[j] > ZERO);
    if (zi || zj) return zi && zj ? 0 : 1;
    const d = 1 - dots[i][j];
    return d < ZERO ? 0 : Math.min(2, d);
  };

  // (a) distance from the centre of the baseline ideas
  const centre = centroid(baseline.map((i) => vecs[i]))!;
  const dist = vecs.map((v) => cosineDistance(v, centre));
  const radius = mean(baseline.map((i) => dist[i]));
  const index = dist.map((d) => noveltyIndex(d, radius));

  // rarity: mean distance to the nearest few neighbours among all ideas
  const k = Math.min(RARITY_NEIGHBOURS, n - 1);
  const rarity = all.map((i) => {
    if (k <= 0) return 0;
    const others = all.filter((j) => j !== i).map((j) => pair(i, j));
    others.sort((p, q) => p - q);
    return mean(others.slice(0, k));
  });
  const order = [...all].sort((i, j) => rarity[j] - rarity[i] || dist[j] - dist[i] || i - j);
  const rank = new Array<number>(n).fill(0);
  order.forEach((i, place) => (rank[i] = place + 1));

  // the closest idea written by a different model
  const nearest = all.map((i) => {
    let best = -1;
    for (const j of all) if (used[j].provider !== used[i].provider && (best < 0 || pair(i, j) < pair(i, best))) best = j;
    return best;
  });

  const positions = layoutFromDots(
    dots,
    all.map((i) => used[i].set === "baseline"),
  );

  const points: Record<string, NoveltyPoint> = {};
  for (const i of all) {
    points[used[i].id] = {
      x: positions[i].x,
      y: positions[i].y,
      dist: round4(dist[i]),
      index: index[i],
      rarity: round4(rarity[i]),
      rank: rank[i],
      nearest_other_model: nearest[i] < 0 ? null : round4(pair(i, nearest[i])),
    };
  }

  // (b) pairwise diversity inside each set
  const spread = (members: number[]) => {
    let total = 0;
    let pairs = 0;
    for (let a = 0; a < members.length; a++)
      for (let b = a + 1; b < members.length; b++) {
        total += pair(members[a], members[b]);
        pairs++;
      }
    return pairs ? total / pairs : 0;
  };
  const stats = (members: number[]): SetStats | null =>
    members.length ? { n: members.length, diversity: round4(spread(members)), mean_dist: round4(mean(members.map((i) => dist[i]))), mean_index: Math.round(mean(members.map((i) => index[i]))) } : null;
  const baseSpread = spread(baseline);
  // A ratio needs two real spreads: at least two ideas in each set, and baseline ideas that are not all identical.
  const uplift = baseline.length >= 2 && platform.length >= 2 && baseSpread > ZERO ? Math.round((spread(platform) / baseSpread) * 100) / 100 : null;

  // where the models disagree: the distance between two models' centres, per set
  const of = (members: number[], provider: ProviderId) => members.filter((i) => used[i].provider === provider);
  const centreGap = (members: number[], a: ProviderId, b: ProviderId) => {
    const ca = centroid(of(members, a).map((i) => vecs[i]));
    const cb = centroid(of(members, b).map((i) => vecs[i]));
    return ca && cb ? round4(cosineDistance(ca, cb)) : null;
  };
  const disagreement: NoveltyState["disagreement"] = [];
  for (let a = 0; a < PROVIDER_IDS.length; a++)
    for (let b = a + 1; b < PROVIDER_IDS.length; b++)
      disagreement.push({ a: PROVIDER_IDS[a], b: PROVIDER_IDS[b], baseline: centreGap(baseline, PROVIDER_IDS[a], PROVIDER_IDS[b]), platform: centreGap(platform, PROVIDER_IDS[a], PROVIDER_IDS[b]) });

  // the ideas the models share: closest pairs across models, and the tightest trio with one idea from each model
  const cross: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (used[i].provider !== used[j].provider) cross.push({ i, j, d: pair(i, j) });
  cross.sort((p, q) => p.d - q.d || p.i - q.i || p.j - q.j);
  const closest_pairs = cross.slice(0, 12).map((p) => ({ a: used[p.i].id, b: used[p.j].id, dist: round4(p.d) }));

  let closest_trio: NoveltyDetail["closest_trio"] = null;
  const lanes = PROVIDER_IDS.map((p) => of(all, p).sort((i, j) => (nearest[i] < 0 ? 9 : pair(i, nearest[i])) - (nearest[j] < 0 ? 9 : pair(j, nearest[j])) || i - j).slice(0, 80));
  if (lanes.length === 3 && lanes.every((l) => l.length)) {
    let best: { ids: number[]; spread: number; sum: number } | null = null;
    for (const i of lanes[0])
      for (const j of lanes[1]) {
        const dij = pair(i, j);
        if (best && dij > best.spread) continue;
        for (const m of lanes[2]) {
          const spread = Math.max(dij, pair(i, m), pair(j, m));
          const sum = dij + pair(i, m) + pair(j, m);
          if (!best || spread < best.spread || (spread === best.spread && sum < best.sum)) best = { ids: [i, j, m], spread, sum };
        }
      }
    if (best) closest_trio = { ids: best.ids.map((i) => used[i].id), spread: round4(best.spread) };
  }

  return {
    engine,
    computed_at: at,
    n,
    points,
    sets: { baseline: stats(baseline), platform: stats(platform), tree: stats(tree) },
    models: PROVIDER_IDS.map((provider) => ({ provider, baseline: stats(of(baseline, provider)), platform: stats(of(platform, provider)) })),
    disagreement,
    uplift,
    baseline_radius: round4(radius),
    closest_pairs,
    nearest_other: Object.fromEntries(all.map((i) => [used[i].id, nearest[i] < 0 ? null : used[nearest[i]].id])),
    closest_trio,
  };
}

// ---------- your ideas against the AI chat answers ----------

/**
 * How your ideas sit against everything the AI chat said. Two questions, both by cosine distance:
 *   ideas_to_chat vs chat_to_chat  is a typical idea of yours further from the nearest chat answer than
 *                                  chat answers are from each other? (ratio above 1 = yes)
 *   spread_ideas vs spread_chat    are your ideas more varied among themselves than the chat answers?
 * Null when there are no ideas or no chat answers.
 */
export function compareWithChat(ideas: readonly { id: string; v: Vec }[], chat: readonly Vec[]): ChatComparison | null {
  if (!ideas.length || !chat.length) return null;
  const c = chat.map(unit);
  const nearestTo = (v: Vec, pool: readonly Vec[]) => Math.min(...pool.map((w) => cosineDistance(v, w)));
  const nearest = Object.fromEntries(ideas.map((x) => [x.id, round4(nearestTo(unit(x.v), c))]));
  const chatNearest = c.length > 1 ? c.map((v, i) => nearestTo(v, c.filter((_, j) => j !== i))) : [];
  return {
    n_ideas: ideas.length,
    n_chat: c.length,
    ideas_to_chat: round4(mean(Object.values(nearest))),
    chat_to_chat: chatNearest.length ? round4(mean(chatNearest)) : null,
    spread_ideas: ideas.length > 1 ? round4(meanPairwiseDistance(ideas.map((x) => unit(x.v)))) : null,
    spread_chat: c.length > 1 ? round4(meanPairwiseDistance(c)) : null,
    nearest,
  };
}

/** Ids of answers that join the baseline only to set the yardstick; they never get a point of their own. */
export const YARDSTICK_PREFIX = "plain:";

/**
 * computeNovelty with extra baseline vectors (the plain chat answers): they set the centre and the
 * radius like the baseline ideas, then are taken out of every per-idea result.
 */
export function computeNoveltyWith(ideas: readonly NoveltyIdea[], vectors: Readonly<Record<string, Vec | undefined>>, extra: readonly { id: string; provider: ProviderId; v: Vec }[], engine: string, at?: string): NoveltyDetail | null {
  const extras = extra.map((x, k) => ({ id: `${YARDSTICK_PREFIX}${k}`, set: "baseline" as const, op: "generate" as const, provider: x.provider }));
  const all: Record<string, Vec | undefined> = { ...vectors, ...Object.fromEntries(extra.map((x, k) => [extras[k].id, x.v])) };
  const r = computeNovelty([...ideas, ...extras], all, engine, at);
  if (!r || !extra.length) return r;
  const mine = (id: string) => !id.startsWith(YARDSTICK_PREFIX);
  const used = extras.filter((x) => Array.isArray(all[x.id])).length;
  return {
    ...r,
    n: r.n - used,
    points: Object.fromEntries(Object.entries(r.points).filter(([id]) => mine(id))),
    closest_pairs: r.closest_pairs?.filter((p) => mine(p.a) && mine(p.b)),
    nearest_other: r.nearest_other ? Object.fromEntries(Object.entries(r.nearest_other).filter(([id]) => mine(id)).map(([id, o]) => [id, o && mine(o) ? o : null])) : undefined,
    closest_trio: r.closest_trio && r.closest_trio.ids.every(mine) ? r.closest_trio : null,
    plain_in_baseline: used,
  };
}

// ---------- the lexical fallback embedding ----------
//
// Used when the Python embedding service is off. It knows nothing about meaning: two texts are
// close when they share words and word pairs. Each text becomes a 512-number vector by hashing
// its features into buckets, weighting rare features up (inverse document frequency over the
// texts in the same call) and scaling to unit length.

const STOP_WORDS = new Set(
  "a an and are as at be been but by can for from had has have if in into is it its not of on or so than that the their them then there these they this to up was were when which while will with you your".split(
    " ",
  ),
);
/** How much a word pair counts next to a single word. Pairs are rarer, so they are weighted down. */
const PAIR_WEIGHT = 0.5;

/** Lower-cased words: letters and digits only, no bare numbers, no single letters, no filler words, plurals folded. */
export function lexicalTokens(text: string): string[] {
  const words =
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .filter((w) => w.length > 1 && !/^\d+$/.test(w) && !STOP_WORDS.has(w))
    .map((w) => {
      if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
      if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
      return w;
    });
}

/** A well-mixed 32-bit hash of a string (FNV-1a with a final avalanche). */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Unit-length vectors, one per text and in the same order. The weights depend on the whole
 * list (a word every text uses counts for less), so always embed the texts you want to compare
 * in ONE call. A text with no usable words becomes a vector of zeros.
 */
export function lexicalEmbed(texts: readonly string[]): number[][] {
  const counted = texts.map((text) => {
    const words = lexicalTokens(text);
    const counts = new Map<string, number>();
    const add = (feature: string) => counts.set(feature, (counts.get(feature) ?? 0) + 1);
    words.forEach((w, i) => {
      add(`w:${w}`);
      if (i + 1 < words.length) add(`p:${w} ${words[i + 1]}`);
    });
    return counts;
  });
  const seenIn = new Map<string, number>();
  for (const counts of counted) for (const feature of counts.keys()) seenIn.set(feature, (seenIn.get(feature) ?? 0) + 1);
  return counted.map((counts) => {
    const v = new Array<number>(LEXICAL_DIM).fill(0);
    for (const [feature, count] of counts) {
      const idf = Math.log((1 + texts.length) / (1 + (seenIn.get(feature) ?? 0))) + 1;
      const weight = (1 + Math.log(count)) * idf * (feature.startsWith("p:") ? PAIR_WEIGHT : 1);
      const h = hash32(feature);
      v[h % LEXICAL_DIM] += h >>> 31 ? -weight : weight; // a signed bucket, so chance collisions cancel out on average
    }
    const len = norm(v);
    return len > ZERO ? v.map((x) => x / len) : v;
  });
}

/** A short fingerprint of a text (64 bits as hex), used to notice that an idea was edited after it was embedded. */
export function textHash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}
