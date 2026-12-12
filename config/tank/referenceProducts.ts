// The idea knowledge base: the real AI gadgets the team fed the Ideas stage, and where they came from.
// Same content as docs/reference-products.md, as data, so the methodology report lists it exactly.
// How it reaches the model: prompts/tank_area_ideas.v1.2.md opens with ten of these products as
// worked examples (`in_prompt`), and asks for ideas "in the style of the reference set".
// Pure data: safe on the server, in the browser and in tests.

export interface ReferenceSource {
  title: string;
  kind: "YouTube video" | "Curated GitHub list" | "Product platform" | "Article";
  /** Who published it, e.g. the YouTube channel. */
  by: string;
  /** Missing for a source that could not be read. */
  url?: string;
  /** For a video: the upload date shown on YouTube. */
  published?: string;
  /** false = listed by the team but could not be read, so nothing was taken from it. */
  used: boolean;
  note: string;
}

/** Links checked on 2026-12-12: each video's title and channel matched, and its page names products in the set below. */
export const REFERENCE_SOURCES: readonly ReferenceSource[] = [
  {
    title: "15 Crazy AI Devices You Can Buy Right Now",
    kind: "YouTube video",
    by: "TechTrends",
    url: "https://www.youtube.com/watch?v=BBdXbYctKLk",
    published: "2026-06-15",
    used: true,
    note: "Video roundup, summarised by the team. Its page names, among others, DockOrb, Looki, Loona, KAMOMO, Sleepal, HHOLOVE YUNO and the Einsen iron.",
  },
  {
    title: "20 AI Gadgets You Can Actually Buy in 2026",
    kind: "YouTube video",
    by: "TechTrends",
    url: "https://www.youtube.com/watch?v=yzNs6HSt970",
    published: "2026-07-04",
    used: true,
    note: "Video roundup, summarised by the team. Its page names, among others, NeoSapien Neo 1, Casio Moflin, NEWYES, DuRoBo Krono, iFLYTEK AINOTE, MemoMind, MIRA and Hypershell.",
  },
  {
    title: "awesome-ai-gadgets",
    kind: "Curated GitHub list",
    by: "tysoncung",
    url: "https://github.com/tysoncung/awesome-ai-gadgets",
    used: true,
    note: "A community-maintained list of AI-powered consumer gadgets and hardware.",
  },
  {
    title: "AI gadgets collection",
    kind: "Product platform",
    by: "Gadget Flow",
    url: "https://thegadgetflow.com/collections/ai-gadgets/",
    used: true,
    note: "A product discovery platform's catalogue of AI gadgets on sale or in crowdfunding.",
  },
  {
    title: "Forbes article on AI wearables",
    kind: "Article",
    by: "Forbes",
    used: false,
    note: "The page refused automated access (403), so nothing was taken from it.",
  },
  {
    title: "Robocraze AI gadgets collection",
    kind: "Product platform",
    by: "Robocraze",
    used: false,
    note: "The site rate-limited access, so nothing was taken from it.",
  },
];

export interface ReferenceProduct {
  name: string;
  form: string;
  job: string;
  /** Blank where the team's notes do not say. */
  twist?: string;
  /** One of the ten worked examples at the top of the ideas prompt. */
  in_prompt?: boolean;
}

export interface ReferenceGroup {
  title: string;
  products: readonly ReferenceProduct[];
}

export const REFERENCE_GROUPS: readonly ReferenceGroup[] = [
  {
    title: "Capture and memory",
    products: [
      { name: "Plaud NotePin", form: "clip or pin", job: "records, transcribes and summarises conversations", twist: "worn, hands-free, the summary arrives by itself", in_prompt: true },
      { name: "Rewind / Limitless Pendant", form: "pendant", job: "searchable memory of what was said", twist: "“ask your day”" },
      { name: "NeoSapien Neo 1", form: "pendant", job: "captures and organises meetings", twist: "automatic, no button" },
      { name: "SwitchBot MindClip", form: "18 g clip", job: "conversation summaries, searchable memory", twist: "extremely light" },
      { name: "Commolytic Note Pro", form: "slim magnetic card", job: "speech-to-text notes", twist: "sticks to the back of a phone" },
      { name: "DockOrb A1", form: "USB-C hub", job: "meeting recorder that also does the hub job", twist: "AI folded into a thing you already own", in_prompt: true },
      { name: "Looki L1", form: "wearable camera", job: "turns the day into a timeline", twist: "lifelogging" },
      { name: "BOYA Notra", form: "recorder", job: "captures phone calls and earbud audio", twist: "records the call, not the room" },
      { name: "Pebble Index O1", form: "ring", job: "notes and calendar by voice", twist: "capture on a finger" },
    ],
  },
  {
    title: "Companions and desk characters",
    products: [
      { name: "Casio Moflin", form: "furry pet-like creature", job: "comfort through emotional response", twist: "reacts to touch and voice, develops a personality", in_prompt: true },
      { name: "Loona", form: "robot dog", job: "companion, gesture and voice", twist: "behaves like a pet" },
      { name: "KAMOMO", form: "soft digital pet", job: "emotional support", twist: "reacts to touch" },
      { name: "Razer AVA Mini", form: "digital pet", job: "companion; turns a real pet into an avatar", twist: "evolves with use" },
      { name: "Dipal D1", form: "pod with a curved 3D OLED", job: "lifelike characters", twist: "the character is the product" },
      { name: "Elecrow AI Panda", form: "desktop panda", job: "learning, weather, answers by voice", twist: "a cute face on a chatbot" },
      { name: "Mokuku", form: "dashboard robot", job: "shows vehicle data with expressive eyes", twist: "data told through emotion", in_prompt: true },
      { name: "AIPAL Dock", form: "desk dock", job: "presence sensing and workflow help", twist: "the desk becomes a control hub" },
      { name: "Friend", form: "pendant", job: "emotional support", twist: "companionship, not productivity" },
    ],
  },
  {
    title: "Home sensing",
    products: [
      { name: "Sleepal AI Lamp", form: "bedside lamp", job: "contactless sleep tracking and light control", twist: "radar plus thermal, nothing worn", in_prompt: true },
      { name: "HHOLOVE YUNO", form: "pet feeder", job: "360-degree camera, behaviour analysis, two-way audio", twist: "the feeder understands the pet", in_prompt: true },
      { name: "Camerahub G350", form: "dual-lens camera", job: "360 tracking, faces and pets, local AI", twist: "recognises family and pets, stays on the device", in_prompt: true },
      { name: "SwitchBot Lock Vision Pro", form: "door lock", job: "face, palm vein and fingerprint entry", twist: "three biometrics" },
      { name: "Einsen automated iron", form: "garment processor", job: "steams and presses clothes", twist: "3D ironing" },
      { name: "Veebac DeskPal", form: "standing desk", job: "radar posture and presence; sets itself up", twist: "the furniture adapts" },
      { name: "Samsung Frame Pro", form: "TV", job: "art when off", twist: "AI picture tuning" },
    ],
  },
  {
    title: "Language, reading and writing",
    products: [
      { name: "Timekettle W4 Pro", form: "earbuds", job: "two-way live translation", twist: "both people wear one" },
      { name: "ili / Pocketalk / Vasco", form: "handheld", job: "translation, offline or from a photo", twist: "no phone needed" },
      { name: "NEWYES AI Pen", form: "scanning pen", job: "explains and translates printed text", twist: "point at a line", in_prompt: true },
      { name: "DuRoBo Krono, iFLYTEK AINOTE 2, Cuneflow", form: "E-Ink notebook", job: "notes, audio sync, summaries", twist: "paper feel, AI behind it" },
      { name: "MemoMind One", form: "glasses", job: "micro-LED display, voice, translation, teleprompter", twist: "a private screen" },
    ],
  },
  {
    title: "Focus, health and body",
    products: [
      { name: "MIRA Dial", form: "rotary dial", job: "blocks distractions across devices", twist: "a physical knob for a digital habit", in_prompt: true },
      { name: "Therabody SleepMask", form: "mask", job: "vibration for sleep", twist: "calm by touch" },
      { name: "RingConn / Circular / Oura", form: "ring", job: "sleep, heart, oxygen, coaching", twist: "nothing on the wrist" },
      { name: "Smart Hip Guardian", form: "worn belt", job: "airbag on a fall", twist: "protects, not just records", in_prompt: true },
      { name: "Hypershell X Pro S", form: "exoskeleton", job: "motor assist for hiking", twist: "AI predicts the step" },
      { name: "Drilllight E-Cones", form: "training cones", job: "LED cues for reaction training", twist: "AI sets the drill" },
      { name: "Luna Band", form: "screen-free band", job: "voice-led health companion", twist: "no screen" },
    ],
  },
  {
    title: "Odd but real (permission to be strange)",
    products: [
      { name: "OIKKEI AI Voice Mouse", form: "mouse", job: "mouse, clicker, recorder and assistant in one" },
      { name: "Godox C100", form: "camera", job: "a camera with a transparent display" },
      { name: "Tacit", form: "headphones", job: "headphones for silent speech" },
      { name: "Intricuit Magic Screen", form: "magnetic touch layer", job: "a magnetic touch layer for a laptop" },
      { name: "DIVOOM MiniToo", form: "speaker", job: "a pixel-display speaker" },
      { name: "Insta360 Luna Ultra", form: "camera", job: "" },
      { name: "Amazfit V1tal", form: "food camera", job: "a food camera" },
      { name: "Lenovo Project Maxwell", form: "", job: "a personal AI twin" },
    ],
  },
];

/** The pattern the model is taught to copy from every entry. */
export const REFERENCE_PATTERN = [
  "One job, said in one line. Never “a smart assistant”.",
  "A familiar form factor: pendant, clip, ring, puck, pen, lamp, dock, pod, mask, dial, glasses, cone or mouse.",
  "A named sensor or signal the AI works from: radar, thermal, microphone, camera, weight, touch, motion or vein scan.",
  "A twist in what it does or who it is for, not in how odd it looks.",
  "A price and a shelf: a shopper can say what it costs and what it sits next to.",
] as const;
