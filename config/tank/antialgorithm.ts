// The antialgorithm seeds (vendor/antialgorithm, MIT, by mankidev): a start point for each engine idea
// that comes from outside the model's own taste, so two runs do not land on the same "most interesting"
// answer. Ported from the IDEA, SETTING and ANCHOR pools of scripts/seed.py; the REGION axis is left out
// because the brief already fixes the place. Used ONLY by the engine's ideas (tank_area_ideas), never by
// the direct AI chat or the "what any AI suggests" answers, so the comparison with plain chatting is fair.

export const ANTI_AXES = {
  verb: [
    "trade", "hide", "build", "repair", "sort", "follow", "trap", "grow", "deliver", "swap",
    "borrow", "steal", "listen", "stack", "balance", "burn", "wash", "guess", "herd", "queue",
    "bargain", "cook", "dig", "signal", "wait", "measure", "lose", "rescue", "copy", "share",
  ],
  constraint: [
    "only one try", "it gets worse when you wait", "you cannot see it directly",
    "someone else controls half of it", "all of it is borrowed and must go back",
    "it only works in one place", "two rules that fight", "the tool wears out with use",
    "the crowd decides", "you are too small for it", "nobody speaks the same language",
    "the reward is also the cost", "it must be done in silence", "it happens to many at once",
  ],
  scale: [
    "one person", "a family", "a street", "a whole town", "a crowd of strangers",
    "a machine", "an animal", "a single room", "two rivals", "a team that does not get along",
  ],
  pressure: [
    "a deadline", "a rival", "a debt", "weather", "a rule that changes", "noise", "hunger",
    "a promise", "a rumor", "running out of space", "a guest who will not leave", "fatigue",
  ],
  setting: [
    "a rooftop", "a parking lot after closing", "a highway service station", "a night bus",
    "a housing block courtyard", "a shopping mall basement", "the industrial edge of town",
    "a stadium after the match", "a train station", "a border crossing", "a student dorm",
    "a market in the rain", "a neighborhood still being built", "an airport at night",
    "a car wash", "a laundromat", "a wedding", "a server room", "a hospital corridor",
    "a school gym", "a gas station far from town", "a food court", "a construction crane cab",
    "a bus depot", "a hotel kitchen", "a police station waiting room", "a hair salon",
    "a local radio station", "a cemetery on a holiday", "a car repair shop", "a back yard",
    "a supermarket at closing time", "an apartment stairwell", "a power plant", "a funeral",
    "a playground at dusk", "a public pool", "a post office", "a phone repair stall",
    "the open land outside town", "the highest place nearby", "the water nearest the town",
  ],
  anchor: [
    "ladder", "bicycle", "glove", "mirror", "bread", "magnet", "compass", "hinge", "fog", "bee",
    "copper", "thread", "lamp", "drum", "sponge", "scissors", "ice", "cactus", "radio", "bridge",
    "key", "feather", "brick", "orange", "train", "coin", "bone", "cloud", "button", "mushroom",
    "wire", "fan", "tooth", "bell", "window", "kite", "ash", "honey", "nail", "moth", "paint",
    "tent", "elevator", "umbrella", "cassette", "dice", "spoon", "candle", "lock", "stairs",
    "battery", "garden hose", "skateboard", "laundry", "traffic cone", "ticket", "alarm clock",
    "snail", "cable", "balloon", "ring", "knot", "crane", "pump", "mask", "barcode", "tire",
    "zip", "comb", "fork", "parachute", "chair", "puddle", "smoke", "chili", "rice", "sand",
    "escalator", "satellite dish", "lemon", "goat", "camel", "bamboo", "lantern", "scooter",
    "vending machine", "pigeon", "ceiling fan", "water tank", "mango", "plastic chair", "antenna",
    "glass bottle", "sunflower", "cardboard box", "headphones", "rug", "tea glass", "bus",
  ],
} as const;

export type AntiAxis = keyof typeof ANTI_AXES;
export type AntiSeed = Record<AntiAxis, string>;
export const ANTI_AXIS_NAMES = Object.keys(ANTI_AXES) as AntiAxis[];

/**
 * `n` seeds, one value per axis each. Values already used in this session (`used`, any axis) and
 * values picked earlier in this call are avoided while the pool allows, as seed.py avoids its history.
 */
export function pickAntiSeeds(n: number, used: readonly string[], rng: () => number = Math.random): AntiSeed[] {
  const taken = new Set(used.map((u) => u.toLowerCase()));
  const out: AntiSeed[] = [];
  for (let k = 0; k < n; k++) {
    const seed = {} as AntiSeed;
    for (const axis of ANTI_AXIS_NAMES) {
      const pool = ANTI_AXES[axis];
      const fresh = pool.filter((v) => !taken.has(v));
      const from = fresh.length ? fresh : pool;
      const value = from[Math.floor(rng() * from.length)];
      seed[axis] = value;
      taken.add(value);
    }
    out.push(seed);
  }
  return out;
}

/** The seed as one line for the prompt and the run log. */
export const antiSeedText = (s: AntiSeed) => ANTI_AXIS_NAMES.map((a) => `${a}: ${s[a]}`).join("; ");
