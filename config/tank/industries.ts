// Stage 3 (Ideas): the "industries" an idea can be made for. Here an industry is a kind of
// AI-native home device: hardware whose main job is done by AI (it listens, sees, understands,
// summarises, translates or talks), as the Plaud NotePin is for notes. Each one names a familiar
// product so the owner knows the shelf it would sit on. A session shows four at a time, picked to
// fit the brief (src/lib/tank/ideaBoard.ts); "Shuffle industries" swaps in four others.
// Pure data: safe on the server, in the browser and in tests.

export interface Industry {
  id: string;
  name: string;
  /** One line, shown under the name and given to the model. */
  description: string;
  /** A lucide-react icon name. The screen maps it to the component (src/components/tank/ideas/icons.ts). */
  icon: string;
  /** Words that, when they appear in a brief, make this area a good fit. Lower case. */
  keywords: string[];
  /** Sample mode only: the product any AI suggests here, and three everyday things a device could attach to. */
  sample: { obvious: string; things: [string, string, string] };
}

const i = (id: string, name: string, description: string, icon: string, keywords: string, obvious: string, things: [string, string, string]): Industry => ({
  id,
  name,
  description,
  icon,
  keywords: keywords.split(" "),
  sample: { obvious, things },
});

export const INDUSTRIES: Industry[] = [
  i("voice-memory", "AI voice notes and memory", "Devices that catch what is said at home and turn it into notes, summaries and reminders, like the Plaud NotePin.", "Mic", "voice note notes record recording recorder conversation conversations said spoken say talk memory remember forget forgotten lost transcribe transcript summary summarise summarize doctor instructions", "AI Voice Recorder", ["fridge door", "dining table", "front door"]),
  i("family-organiser", "AI family organisers", "Calendars, lists and chores that organise themselves from what the family says, like an AI wall calendar.", "CalendarDays", "family families parents busy schedule schedules calendar plan plans planning list lists chore chores errands school pick-up pickup appointment appointments organise organize promise promised", "AI Family Calendar Display", ["fridge door", "school-bag hook", "kitchen wall"]),
  i("kids-learning", "AI for children's learning and play", "Screen-free storytellers, tutors and companions for children, like an AI story speaker.", "Blocks", "child children kid kids toddler toddlers son daughter bedtime story stories learn learning homework reading school play toy toys curious questions", "AI Storytelling Speaker", ["bookshelf", "desk", "bedside table"]),
  i("language", "AI translation and languages", "Help across languages at home, with grandparents, helpers or a child learning, like AI translator earbuds.", "Languages", "language languages translate translation translator dialect dialects mandarin chinese malay tamil english hokkien cantonese grandparent grandparents helper helpers foreign", "AI Translator Device", ["dining table", "kitchen counter", "desk"]),
  i("kitchen", "AI in the kitchen", "Cooking help that sees, weighs or listens, like an AI recipe display or a camera thermometer.", "CookingPot", "kitchen cook cooking meal meals food recipe recipes fridge groceries grocery dinner lunch breakfast diet", "AI Recipe Display", ["stove top", "fridge shelf", "chopping board"]),
  i("companions", "AI companions and home robots", "Devices with a personality that keep someone company or help around the home, like a desk robot or a robot pet.", "Bot", "companion companions company lonely loneliness alone robot robots chat friend pet-like elderly grandparent personality", "AI Companion Robot", ["sofa", "desk", "bedside table"]),
  i("vision", "AI cameras that understand", "Cameras whose model names what they see and says only what matters, like an AI bird feeder.", "ScanEye", "camera cameras see seeing vision watch spot spotted recognise recognize identify photo photos balcony window bird birds", "AI Smart Camera", ["window", "balcony rail", "shelf"]),
  i("sleep", "AI sleep and calm", "Devices that learn how a household sleeps and winds down, like an AI sunrise alarm.", "BedDouble", "sleep asleep bed bedroom night wake waking nap tired insomnia calm stress relax rest snore snoring", "AI Sleep Tracker", ["bedside table", "pillow", "headboard"]),
  i("health", "AI health at home", "Making sense of medicines, measurements and symptoms between visits to the doctor.", "HeartPulse", "health medicine medicines medication pill pills blood pressure illness sick doctor doctors clinic chronic symptoms caregiver carer", "AI Health Monitor", ["medicine cabinet", "bedside table", "bathroom mirror"]),
  i("pets", "AI for pets", "Feeders, cameras and toys that understand animals, like an AI pet camera.", "PawPrint", "pet pets dog dogs cat cats puppy kitten animal animals feed feeding bark barking", "AI Pet Camera", ["food bowl", "pet bed", "back door"]),
  i("security", "AI security and visitors", "Doors and cameras that recognise who is there and what is happening, like an AI video doorbell.", "KeyRound", "security safe safety lock door doors key keys entry visitor visitors delivery deliveries parcel parcels intruder", "AI Video Doorbell", ["front door", "letterbox", "gate"]),
  i("energy", "AI energy and comfort", "Devices that learn how the home uses power, cooling and light, like an AI thermostat.", "Zap", "energy power electricity bill bills aircon air-con cooling heating fan light lights utility utilities save saving", "AI Smart Thermostat", ["wall socket", "aircon remote", "light switch"]),
  i("work-from-home", "AI for working from home", "Meeting capture, focus and desk help for people who work from home, like an AI meeting speakerphone.", "Laptop", "work working office desk remote meeting meetings call calls focus study studying email emails zoom", "AI Meeting Speakerphone", ["desk", "monitor stand", "door handle"]),
  i("accessibility", "AI accessibility", "Seeing, hearing and reading help for people with limited sight, hearing or memory, like AI glasses that read aloud.", "Accessibility", "accessibility disabled disability blind sight vision-impaired deaf hearing memory dementia read reading aloud elderly", "AI Reading Assistant", ["front door", "kitchen counter", "armchair"]),
  i("memories", "AI photos and family memories", "Frames, albums and keepsakes that sort and tell the family's story, like an AI photo frame.", "Images", "photo photos picture pictures memory memories album albums frame family history story stories grandparent grandparents keepsake", "AI Photo Frame", ["living-room shelf", "hallway wall", "bedside table"]),
  i("fitness", "AI fitness and coaching", "Coaching at home that counts, corrects and encourages, like an AI fitness mirror.", "Dumbbell", "fitness exercise workout gym yoga stretch recovery physio strength posture run running coach coaching", "AI Fitness Mirror", ["exercise mat", "door frame", "water bottle"]),
];

export const industryById = (id: string | null | undefined) => INDUSTRIES.find((x) => x.id === id) ?? null;

// ---------- industries the owner types in ----------
// A session can carry up to MAX_CUSTOM industries of its own (session.custom_industries). They look
// like the catalogue's: an id, a name, a one-line description given to the model, and an icon.

export const MAX_CUSTOM = 4;
export const CUSTOM_PREFIX = "custom-";
export const CUSTOM_NAME_MAX = 60;
export const CUSTOM_DESCRIPTION_MAX = 200;

/** An industry from the catalogue, or else one of the session's own. */
export const industryIn = (custom: readonly Industry[] | undefined, id: string | null | undefined): Industry | null => industryById(id) ?? custom?.find((x) => x.id === id) ?? null;

const clean = (t: unknown, max: number) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max).trim();
const idPart = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "industry";

/**
 * An industry from what the owner typed: a name and, optionally, one line on it. Returns null when
 * there is no name. The id comes from the name, so typing the same name again finds the same industry.
 */
export function makeCustomIndustry(input: { name?: unknown; description?: unknown }): Industry | null {
  const name = clean(input.name, CUSTOM_NAME_MAX);
  if (!name) return null;
  const description = clean(input.description, CUSTOM_DESCRIPTION_MAX) || `AI-native home devices for ${name.toLowerCase()}: hardware whose main job is done by AI.`;
  return {
    id: `${CUSTOM_PREFIX}${idPart(name)}`,
    name,
    description,
    icon: "Sparkles",
    keywords: [],
    sample: { obvious: `AI ${name} Assistant`, things: ["kitchen counter", "front door", "desk"] },
  };
}
/** The four areas shown first for the example brief, in screen order. They match the hand-written sample ideas. */
export const EXAMPLE_INDUSTRY_IDS = ["voice-memory", "family-organiser", "kids-learning", "language"];
export const INDUSTRIES_SHOWN = 4;
/** The most industries the board can hold at once (a shuffle or a fresh start still shows INDUSTRIES_SHOWN). */
export const INDUSTRIES_MAX = 6;
export const IDEAS_PER_INDUSTRY = 3;
