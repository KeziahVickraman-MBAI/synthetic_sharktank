// The scripted example: what SAMPLE MODE returns for the example brief (a store owner selling
// AI-native gadgets, like the Plaud NotePin, to busy parents whose family life is said out loud and
// then lost).
// Hand-written so the sample shows the real pattern the platform is about:
// - Asked plainly, every model lands on the same few products: an AI voice recorder, an AI calendar
//   display, an AI assistant speaker. These are the "obvious answers" (the baseline).
// - With a what-if card, a persona and a forced distant analogy, the ideas spread out, while the AI
//   stays the heart of every product: it listens, understands, summarises, translates or tells.
// Pure data: safe in the browser and on the server.
import type { z } from "zod";
import type { BaselineIdeaOutput, Persona, PlatformIdeaOutput, ProviderId, Provocation } from "../types";

type BaselineIdea = z.infer<typeof BaselineIdeaOutput>;
type PlatformIdea = z.infer<typeof PlatformIdeaOutput>;

const plain = (name: string, pitch: string, description: string, materials: string[], dims: [number, number, number], form: string): BaselineIdea => ({
  name,
  pitch,
  description,
  materials,
  length_mm: dims[0],
  width_mm: dims[1],
  height_mm: dims[2],
  form,
});
const pushed = (name: string, pitch: string, description: string, materials: string[], dims: [number, number, number], form: string, analogy: string): PlatformIdea => ({
  ...plain(name, pitch, description, materials, dims, form),
  analogy,
});

/** The four what-if cards dealt for the example brief (one of each kind). */
export const EXAMPLE_CARDS: Provocation[] = [
  { id: "ex-goal", kind: "goal", title: "Change the goal", text: "Stop trying to record everything. Keep only the one sentence in a conversation that someone will need again, and let the rest go.", source: "deck" },
  { id: "ex-constraint", kind: "constraint", title: "Ignore a usual constraint", text: "An AI note-taker does not have to come with a screen or an app. Let what it understood come back as something you can hold, hear or see from across the room.", source: "deck" },
  { id: "ex-environment", kind: "environment", title: "Use it somewhere absurd", text: "Design it for a ship's bridge, where every order is said aloud, repeated back and logged, then bring what survives back to the family flat.", source: "deck" },
  { id: "ex-borrow", kind: "borrow", title: "Borrow from an unrelated field", text: "Steal the working principle of something that keeps a record without anyone writing it down: a ship's log, a tally stick, the drum of a music box.", source: "deck" },
];

/** The wild-card personas for the example brief. */
export const EXAMPLE_PERSONAS: Persona[] = [
  { id: "ex-radio", name: "A ship's radio officer in 1912", world: "The wireless room of an ocean liner", lens: "Every message is short, timed, repeated back to confirm and written in the log. Nothing that matters is ever only spoken.", source: "deck" },
  { id: "ex-engineer", name: "A Star Trek engineer", world: "The engine room of a starship", lens: "Treats the home as a ship: you speak to the computer, it confirms, logs and reminds, and nothing said on the bridge is forgotten.", source: "deck" },
  { id: "ex-toymaker", name: "A 1920s toymaker", world: "A tin-toy workshop before plastic", lens: "The mechanism should be visible and delightful. A child should understand what the device heard just by watching it move.", source: "deck" },
];

// ---------- the obvious answers ----------

const VOICE_RECORDER = plain(
  "AI Voice Note Recorder",
  "A clip-on AI recorder that transcribes family conversations and sends summaries to a phone app.",
  "A slim recorder clips to a shirt or sticks to the back of a phone. Press the button and it records, then the AI turns the recording into a transcript, a summary and a list of to-dos in a phone app. It can record calls and meetings as well as conversations at home.",
  ["Aluminium and ABS housing", "Two microphones", "Circuit board with Bluetooth", "Rechargeable battery"],
  [86, 54, 6],
  "A thin card 86 x 54 x 6 with corner radius 6 and a magnetic back plate, a button of diameter 8 and a status light window 4 across.",
);
const FAMILY_DISPLAY = plain(
  "AI Family Calendar Display",
  "A wall-mounted touchscreen that turns spoken requests into a shared family calendar and to-do list.",
  "A 10-inch touchscreen hangs in the kitchen. Family members say what is coming up and the AI adds it to a shared calendar, sorts it by person and sends reminders to everyone's phones. It can also read school emails and add the dates it finds.",
  ["ABS frame", "10-inch touchscreen display", "Microphone and circuit board", "Power cable"],
  [260, 170, 22],
  "A flat frame 260 x 170 x 22 with corner radius 10 and a 2.5 wall, a screen window 230 x 140 in the front and a wall bracket slot on the back.",
);
const ASSISTANT_SPEAKER = plain(
  "AI Home Assistant Speaker",
  "A smart speaker with an AI assistant that answers questions, sets reminders and remembers family notes.",
  "A compact speaker sits on the kitchen counter. Its AI assistant answers questions, sets timers and reminders, and keeps a list of notes the family dictates. Everything said to it is sent to a cloud service and shown in a phone app.",
  ["ABS plastic housing", "Fabric speaker grille", "Circuit board with microphone and speaker"],
  [100, 100, 120],
  "A cylinder of diameter 100 and height 120 with a 2.5 wall, a fabric grille around the lower 80, a light ring 6 tall under the top face and a cable notch 12 wide at the back.",
);
const STORY_SPEAKER = plain(
  "AI Storytelling Speaker",
  "A children's speaker that tells AI-made bedtime stories and answers questions.",
  "A rounded speaker with a soft-touch shell sits on the child's shelf. The child asks for a story and the AI makes one up and reads it aloud. Parents set the time limits and topics in a phone app.",
  ["Soft-touch ABS housing", "Speaker and microphone", "Circuit board", "Rechargeable battery"],
  [110, 110, 90],
  "A rounded cube 110 x 110 x 90 with corner radius 30 and a 2.5 wall, a speaker grille of diameter 60 on the front and a large button of diameter 30 on the top.",
);
const TRANSLATOR = plain(
  "AI Translator Device",
  "A handheld device that translates conversations between two languages in real time.",
  "A small handheld with a screen and two buttons. Each person presses their button and speaks, and the AI translates aloud and shows the text on the screen. It covers forty languages and needs a data connection for most of them.",
  ["ABS housing", "Touchscreen display", "Microphone and speaker", "Rechargeable battery"],
  [120, 50, 14],
  "A slim bar 120 x 50 x 14 with corner radius 8, a screen window 60 x 40 on the front, two buttons of diameter 10 and a speaker slot 20 x 3.",
);

/** A near-copy of an obvious answer, as another model lane would word it. Asked plainly, the lanes agree. */
const copyOf = (base: BaselineIdea, name: string, pitch: string, scale: number): BaselineIdea => ({
  ...base,
  name,
  pitch,
  length_mm: Math.round(base.length_mm * scale),
  width_mm: Math.round(base.width_mm * scale),
  height_mm: Math.max(5, Math.round(base.height_mm * scale)),
});

export const EXAMPLE_BASELINE: Record<ProviderId, BaselineIdea[]> = {
  claude: [VOICE_RECORDER, FAMILY_DISPLAY, ASSISTANT_SPEAKER],
  gpt: [
    copyOf(VOICE_RECORDER, "NoteMate AI Voice Recorder", "A pocket AI voice recorder that records family conversations and turns them into summaries and to-do lists.", 1.05),
    copyOf(FAMILY_DISPLAY, "FamilyHub AI Calendar Display", "A kitchen display with an AI assistant that keeps the family calendar and shopping list up to date by voice.", 0.95),
    copyOf(ASSISTANT_SPEAKER, "HomeMind AI Assistant Speaker", "An AI speaker that answers questions and remembers what the family tells it.", 0.9),
  ],
  open: [
    copyOf(ASSISTANT_SPEAKER, "AI Assistant Speaker", "A smart speaker with an AI assistant for the family.", 0.95),
    copyOf(VOICE_RECORDER, "AI Voice Recorder", "An AI voice recorder that transcribes and summarises conversations.", 0.95),
    TRANSLATOR,
  ],
};

// ---------- the ideas pushed away from the average ----------
// Each one is a real-looking AI gadget (docs/reference-products.md): one job, a familiar form, a named
// sensor, a rival on the shelf, a price and a buyer. The analogy decides what it DOES, not how it looks.

const DOC_SLIP = pushed(
  "Doc Slip",
  "A card-thin clip that records a doctor's visit and keeps only the instructions, then deletes the audio.",
  "Press the slip on the back of a phone or clip it to a shirt before the consultation. Two microphones feed a speech model on the device, and a small language model keeps only what someone has to do: which medicine, how much, how often and when to come back. It sits beside the Plaud NotePin but is made for one job and keeps nothing else: the recording is wiped once the instructions are saved to a card in the app. About S$129 plus S$9 a month for unlimited summaries, for the working parent who attends their parents' appointments and forgets half of it by the car park.",
  ["ABS and aluminium shell", "Two MEMS microphones and AI chip on a circuit board", "Magnet and clip", "Rechargeable battery"],
  [86, 54, 5],
  "A thin card 86 x 54 x 5 with corner radius 6 and a 2 wall, a magnetic back plate, a record button of diameter 8 and a status light window 4 across.",
  "Borrowed from letterpress printing: type is set, printed once and released, so the page is the record and the press keeps nothing.",
);
const HOLDFAST = pushed(
  "Holdfast",
  "A key-ring tag that holds a promise you say aloud, buzzes harder as it falls due and lets go when you say it is done.",
  "Squeeze the tag and say 'I will collect the dry cleaning on Thursday.' A microphone and a speech model on the device work out the promise and the deadline, and a small motor buzzes a little firmer each hour as it nears. Saying 'done' lets it go. It sits next to a Tile tag, but where a Tile finds keys, this reminds you of what you said you would do. About S$69, for a parent who makes promises in the lift and forgets them by lunch.",
  ["Silicone-coated ABS shell", "Microphone, vibration motor and AI chip on a circuit board", "Steel key ring", "Coin-size rechargeable battery"],
  [55, 35, 12],
  "A rounded tag 55 x 35 x 12 with corner radius 10 and a 2 wall, a key-ring loop of diameter 12 at one end, a microphone hole of diameter 2 and a squeeze plate 20 wide on the face.",
  "Borrowed from sailors' knots: a hitch holds harder the more it is pulled and comes loose in a second when its job is done.",
);
const LOCKGATE = pushed(
  "Lockgate",
  "A slim door-frame strip that keeps spoken messages for each person and plays the right ones as that person walks in.",
  "Press the strip and say 'Tell Mum the plumber moved to Friday.' A mic array and speech model on the device file it under Mum. A radar sensor and the tag on each person's keys tell it who has walked through, and it says their messages once, in one sentence, then lets them go. It sits beside an Aqara door sensor but carries what the family said, not just that a door opened. About S$89, for a household whose members are never home at the same time.",
  ["ABS strip in two parts", "Microphone array and speaker", "60 GHz radar chip and AI chip on a circuit board", "Adhesive back and rechargeable battery"],
  [300, 28, 16],
  "A strip 300 x 28 x 16 with corner radius 6 and a 2 wall, a speaker grille of diameter 18 at the top, a press bar 120 x 10 in the middle and a radar window 20 x 10 at the foot.",
  "Borrowed from canal locks: a boat waits in the chamber until the water ahead is ready, so a message waits until its person arrives.",
);
const SWITCHYARD = pushed(
  "Switchyard",
  "A dining-table puck that hears the plans made over dinner and sends each one to the right person's calendar.",
  "Put the puck in the middle of the table and spin the top to turn the light on, which is the only time it listens. A ring of microphones and a speaker-recognition model catch plans such as 'Ah Ma's lunch is on the 14th, you drive', work out who they belong to and add them to that person's calendar. A quarter turn reads the week ahead to the table. It sits next to the Skylight calendar, which needs typing, where this needs only talking. About S$149, for a family that plans over dinner and loses it by morning, with no camera and no cloud: it listens only while the light is on.",
  ["Bamboo-effect ABS turning top", "Six-microphone ring and speaker", "AI chip, Wi-Fi and light ring on a circuit board", "Rechargeable battery"],
  [140, 140, 38],
  "A disc of diameter 140 and height 38 with a 2.5 wall, a turning top of diameter 120 and thickness 12, six microphone holes of diameter 3 around the base and a light ring 4 wide at the edge.",
  "Borrowed from railway turntables: one short pivoting track sends each engine onto the right line, so one object at the table routes each plan to the right person.",
);
const BEADLINE = pushed(
  "Beadline",
  "A fridge light bar with a column for each family member that lights a bead for every job said aloud and clears it when done.",
  "Say 'Jun, take out the recycling tonight' within a few metres and a far-field microphone and speaker-recognition model work out who and what. One bead lights in Jun's column; tapping it plays the job back, and saying 'recycling done' clears it. The bar sits next to the Hatch light, but it shows open jobs instead of the time. About S$99, for parents who are tired of repeating the same chore three times.",
  ["ABS bar with diffuser", "Twelve addressable LEDs", "Microphone, speaker and AI chip on a circuit board", "Magnet strip and USB-C power"],
  [320, 46, 16],
  "A bar 320 x 46 x 16 with corner radius 8 and a 2 wall, a diffuser window 280 x 30 with four columns of three LEDs, a speaker grille of diameter 14 at one end and a magnet strip on the back.",
  "Borrowed from the abacus: the position of a bead on a rail keeps a count without ink, power or memory, so the state is read at a glance.",
);
const BAGCAST = pushed(
  "Bagcast",
  "A school-bag tag with an e-ink screen that shows, the night before, what tomorrow needs, and ticks each item off as it goes in.",
  "Parents forward the school's messages and say what the teacher mentioned at pick-up. A language model keeps only what the child must bring or do tomorrow and puts it on the e-ink tag. NFC stickers on the PE kit and library book tick them off as they pass the bag. It sits beside an AirTag, which finds a bag, where this tells a child what is in it. About S$79, for a parent who packs the bag at 10pm.",
  ["ABS and silicone tag", "3-inch e-ink display", "NFC reader, Wi-Fi and AI chip on a circuit board", "Rechargeable battery"],
  [80, 55, 9],
  "A tag 80 x 55 x 9 with corner radius 8 and a 2 wall, an e-ink window 60 x 36 on the front, a strap loop of diameter 8 at the top and an NFC reader zone 40 across at the back.",
  "Borrowed from weathervanes: a balanced arrow turns by itself to show what is coming, so you know before you step outside.",
);
const QUILLO = pushed(
  "Quillo",
  "A pebble-sized crank toy where a child asks why, and a wind of the crank at bedtime plays one answer as a short story.",
  "A child holds the pebble and asks 'Why do cats purr?' A microphone keeps the question and a small light drops across the screen like a marble. At bedtime, a turn of the crank picks one question and a language model on the device tells the answer as a story for the child's age. It sits next to the Yoto Player but has nothing to load and no screen to stare at. About S$79, with extra story packs on sale for new topics, and parents can read the day's questions in the app.",
  ["Soft-touch ABS shell", "Brass crank", "Microphone, speaker and AI chip on a circuit board", "Rechargeable battery"],
  [75, 75, 45],
  "A rounded pebble 75 x 75 x 45 with corner radius 30 and a 2.5 wall, a crank 30 long on one side, a speaker grille of diameter 25 on the front and a question light 6 across at the top.",
  "Borrowed from music boxes: pins on a turning drum play a pattern set long before, so one wind plays one tune.",
);
const INKLIGHT = pushed(
  "Inklight",
  "A desk lamp with a camera that reads a child's drawings and tells a spoken story from whatever is on the page.",
  "The child draws a dragon and a hawker stall and slides the page under the lamp. A camera reads the drawing and a language model weaves a story from exactly those characters, told in a warm voice. A new sketch added mid-story changes what happens next. It sits beside the Yoto, which needs bought cards, where the cards here are the child's own. About S$169, for a family that wants screen-free play that grows with the child.",
  ["ABS lamp body", "Camera and LED ring", "Speaker and AI chip on a circuit board", "Weighted base"],
  [150, 150, 320],
  "A lamp with a base of diameter 150 and height 20, a stem 14 across and 260 tall, and a head 90 x 60 x 40 holding a camera of diameter 12 and a ring of LEDs.",
  "Borrowed from hand looms: threads lifted in turn let the shuttle pass, so a few separate drawings weave into one cloth.",
);
const BOBMARK = pushed(
  "Bobmark",
  "A bookmark clip that listens to a child read aloud, helps with the hard words and raises a flag after each well-read page.",
  "The clip sits on the page edge. A microphone and a speech model on the device follow the child reading aloud, give a hard word quietly when the child stalls and raise a small flag at the end of a well-read page. It sits next to the Scanmarker pen but works on any paper book. About S$59, and the parent gets one line each evening on how many pages and which words were hard.",
  ["Polypropylene clip", "Microphone and AI chip on a circuit board", "Micro servo and flag", "Rechargeable battery"],
  [80, 30, 25],
  "A C-shaped clip 80 x 30 x 25 with a jaw 3 thick, an electronics pod 50 x 25 x 15 on top and a flag 30 tall on a pivot at one end.",
  "Borrowed from fishing floats: a float sits still until something happens below, then bobs, so the signal comes without looking down.",
);
const TALKSPAN = pushed(
  "Talkspan",
  "A two-faced table speaker that translates between a grandparent's dialect and a grandchild's English as they talk.",
  "Many grandparents speak Hokkien, Cantonese or Teochew and many grandchildren speak only English. Each face of the speaker towards one person lights up when they talk, and the other face says the translation at talking pace. A pair of far-field microphone arrays and a dialect model on the device do the work, and it learns family names so it does not translate them. It sits next to Pocketalk, which covers 82 languages but not these dialects. About S$179 plus S$6 a month for new dialect packs, for the dinner table.",
  ["ABS housing in two parts", "Two microphone arrays and two speakers", "AI chip on a circuit board", "Rechargeable battery"],
  [180, 70, 90],
  "A bridge shape 180 long, 70 wide and 90 tall with a 2.5 wall, an arch 100 wide and 40 tall cut under the middle, and a speaker face 60 x 60 with a light strip at each end.",
  "Borrowed from suspension bridges: two towers and the cable between them carry a load across a gap neither side could cross alone.",
);
const STEPLINE = pushed(
  "Stepline",
  "A magnetic fridge panel that plays the morning's instructions to a helper one step at a time, in their own language.",
  "The parent presses the panel and speaks in English: what to cook, when school ends, what to buy. A speech model and a translation model on the device turn it into short steps in Tagalog, Bahasa or Burmese and show them on an e-ink strip. The helper taps for the next step when ready and can answer in their own language, and the parent hears the reply in English later. It sits next to Google Translate on a phone but works hands-free in the kitchen. About S$129.",
  ["ABS panel with magnet back", "Microphone and speaker", "E-ink strip and AI chip on a circuit board", "Rechargeable battery"],
  [90, 140, 14],
  "A panel 90 x 140 x 14 with corner radius 8 and a 2 wall, an e-ink strip 70 x 90 on the front, a press plate of diameter 40 at the foot and a speaker grille near the top.",
  "Borrowed from rain chains: water runs down a chain of cups in plain sight, one cup at a time, instead of hiding in a pipe.",
);
const SCENEDIAL = pushed(
  "Scenedial",
  "A dial on a child's desk that starts a short spoken Mandarin conversation set in whichever scene it is turned to.",
  "Eight scenes are printed around the dial: the hawker centre, the MRT, the clinic, a birthday party. Turning it to one starts a five-minute chat with an AI voice playing a character there, at the child's level, which slows down and repeats when the child stalls. It sits next to the MIRA Dial in form but for speaking, not blocking. About S$99, with new scene packs to add more places, for a parent who cannot practise Mandarin with their child every night.",
  ["ABS dial and base", "Rotary encoder", "Microphone, speaker and AI chip on a circuit board", "Rechargeable battery"],
  [110, 110, 45],
  "A disc of diameter 110 and height 45 with a 2.5 wall, a turning ring 15 wide around the top with eight scene windows, a speaker grille of diameter 36 in the centre and a charging port 10 wide.",
  "Borrowed from astrolabes: nested rings turned by hand show the sky for any place and date, so one turn sets the whole scene.",
);

export const EXAMPLE_PLATFORM: Record<ProviderId, PlatformIdea[]> = {
  claude: [DOC_SLIP, SWITCHYARD, QUILLO],
  gpt: [HOLDFAST, INKLIGHT, TALKSPAN],
  open: [LOCKGATE, BEADLINE, STEPLINE],
};

// ---------- Stage 3 (Ideas): the four sample areas, three ideas and one obvious answer each ----------

export const EXAMPLE_BY_INDUSTRY: Record<string, { ideas: PlatformIdea[]; domains: string[]; obvious: BaselineIdea }> = {
  "voice-memory": { ideas: [DOC_SLIP, HOLDFAST, LOCKGATE], domains: ["Letterpress printing", "Sailors' knots", "Canal locks"], obvious: VOICE_RECORDER },
  "family-organiser": { ideas: [SWITCHYARD, BEADLINE, BAGCAST], domains: ["Railway turntables", "The abacus", "Weathervanes"], obvious: FAMILY_DISPLAY },
  "kids-learning": { ideas: [QUILLO, INKLIGHT, BOBMARK], domains: ["Music boxes", "Hand looms", "Fishing floats"], obvious: STORY_SPEAKER },
  language: { ideas: [TALKSPAN, STEPLINE, SCENEDIAL], domains: ["Suspension bridges", "Rain chains", "Astrolabes"], obvious: TRANSLATOR },
};

/** Scripted "Augment with AI" results, by the name of the idea being improved. Fields left out are kept from the earlier version. */
export const EXAMPLE_AUGMENTS: Record<string, Partial<PlatformIdea> & { name: string; pitch: string; description: string; change: string }> = {
  "Doc Slip": {
    name: "Doc Slip Pair",
    pitch: "A card-thin clip that records a doctor's visit and sends two cards: how the patient should feel and what to watch for, and a separate jobs-and-dates card for whoever collects the medicines.",
    description:
      "Press the slip on a phone or clip it on before the consultation. Two microphones feed a speech model on the device, and a small language model sorts what must be done by who does it. The patient's card says what to watch for; the second card goes to the family member who collects prescriptions and books follow-ups, with only their jobs and dates. The recording is wiped once both cards are saved. About S$149, next to the Plaud NotePin, for families who share the care of a parent.",
    change: "It now splits the instructions into two cards, so each one reaches the person who acts on it.",
  },
  Quillo: {
    name: "Quillo Duet",
    pitch: "A pebble-sized crank toy that collects a child's why-questions and, at bedtime, answers one in a parent's recorded voice when there is one, or as an AI story when not.",
    description:
      "A child asks 'why' into the pebble and a light drops across it. During the day the parent sees the questions in the app and can record their own answer to any of them, even from the office. At bedtime, a turn of the crank plays one answer: the parent's voice when there is one, otherwise a story made for the child's age by a language model. About S$89, next to the Yoto Player, for working parents who want to answer the questions that matter to them.",
    materials: ["Soft-touch ABS shell", "Brass crank", "Microphone, speaker and AI chip on a circuit board", "Wi-Fi and rechargeable battery"],
    change: "Parents can now answer a question in their own voice, so the AI fills the gaps instead of replacing them.",
  },
  Talkspan: {
    name: "Talkspan Archive",
    pitch: "A two-faced table speaker that translates between a grandparent's dialect and a grandchild's English and, with the family's permission, keeps the stories worth keeping.",
    description:
      "The speaker sits between grandparent and grandchild and translates as they talk. When the grandparent tells a story about the old kampong, the grandchild presses the top to keep it. The device saves the story in the dialect and in English, with names and places kept as they were said, using a dialect model on the device. About S$219, next to Pocketalk, for a family that would otherwise lose the dialect with the generation that speaks it.",
    change: "It now keeps the stories worth keeping, in both languages, so the device saves the dialect as well as bridging it.",
  },
};
