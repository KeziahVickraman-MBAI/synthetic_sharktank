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

const ECHO_CARD = pushed(
  "Echo Card",
  "A table puck that listens to a doctor's visit or call and prints a pocket card with only the instructions: doses, dates and the next step.",
  "Families forget half of what a doctor says before they reach the car park. Put the puck on the table and press its top when the doctor starts to speak. A speech model on the device turns the talk into text, and a small language model keeps only what someone has to do: which medicine, how much, how often, what to watch for and when to come back. A thermal printer inside prints it as a card the size of a business card, in plain words, before the family has left the room. The recording is wiped once the card is printed, so nothing is stored and nothing leaves the home.",
  ["Polypropylene housing in two parts", "Microphone array and AI chip on a circuit board", "Thermal printer and paper roll", "Rechargeable battery"],
  [90, 90, 48],
  "A disc of diameter 90 and height 48 with a 2.5 wall, a press plate of diameter 60 on top with a light ring around it, and a card slot 58 x 3 in the side.",
  "Borrowed from letterpress printing: letters are set, printed once and released, so the page is the record and the type keeps nothing.",
);
const PROMISE_KNOT = pushed(
  "Promise Knot",
  "A fridge magnet you squeeze while saying a promise; it holds the promise, glows until it is kept and loosens when someone says it is done.",
  "Promises made in passing in a busy family are forgotten by the weekend. Squeeze the soft knot on the fridge and say what you will do: 'I will buy the rice on Thursday.' A speech model on the device works out who promised, what and by when, and the knot's light ring turns amber. When the person walks past and says 'rice is done', it turns green and lets the promise go. On the day a promise is due, the knot glows a little brighter each hour. Nothing is typed, and the list lives on the fridge, not in an app nobody opens.",
  ["Silicone knot over an ABS core", "Microphone and AI chip on a circuit board", "LED light ring", "Magnet and rechargeable battery"],
  [70, 70, 40],
  "A rounded knot shape inside a disc of diameter 70 and height 40 with a 2.5 wall, a light ring of diameter 60 around the face, a magnet pocket of diameter 30 in the back and a charging port 10 wide.",
  "Borrowed from sailors' knots: a hitch holds harder the more it is pulled, yet comes loose in a second when its job is done.",
);
const HANDOVER_BOWL = pushed(
  "Handover Bowl",
  "A key bowl by the front door that tells each person, as they drop their keys, the one thing said at home today that they need to know.",
  "Each key ring gets a small tag, so the bowl knows whose keys landed in it without a camera. During the day, family members press the bowl's rim and say what the others need to hear: 'Tell Mum the plumber moved to Friday.' The AI on the device sorts each message by who it is for. When that person's keys drop in, the bowl says it once, in one sentence, and lets it go. It is a handover between shifts, like the one nurses give, for a family that is never home at the same time.",
  ["Ceramic-look ABS bowl", "Key ring tags and reader coil", "Microphone, speaker and AI chip on a circuit board", "Power cable"],
  [180, 180, 60],
  "A bowl of diameter 180 and height 60 with a 3 wall, a flat base of diameter 120 holding a reader coil, a pressable rim 12 wide and a speaker grille of 12 slots in the side.",
  "Borrowed from canal locks: a boat waits in the chamber until the water on the other side is ready, then passes through, so a message waits until its person arrives.",
);
const TURNTABLE = pushed(
  "Turntable Planner",
  "A dining-table turntable that hears the plans made over dinner and routes each one to the right person's calendar.",
  "A low lazy susan sits in the middle of the dining table with a ring of microphones in its base. When dinner talk turns to plans ('Ah Ma's birthday lunch is on the 14th, you drive'), the AI on the device catches the decision, who it belongs to and the date, and adds it to that person's calendar. Turning the top a quarter turn reads back the week ahead to the whole table. It only listens while its light is on, and the light is turned on by spinning the table.",
  ["Bamboo or ABS turning top", "Ball-bearing ring", "Microphone array and AI chip on a circuit board", "Speaker and power cable"],
  [300, 300, 40],
  "A turning disc of diameter 300 and thickness 14 on a base of diameter 220 and height 26 with a 3 wall, a ring of six microphone holes of diameter 3 around the base and a light ring 4 wide at its edge.",
  "Borrowed from railway turntables: one short pivoting track sends every engine onto the right line, so one object at the table routes each plan to the right person.",
);
const CHORE_ABACUS = pushed(
  "Chore Abacus",
  "A rail of beads on the fridge that slides a bead under a family member's name when a chore is said aloud, and back again when it is done.",
  "Say 'Jun, take out the recycling tonight' near the rail and a speech model on the device works out who and what. A small motor slides a coloured bead along the rail into that person's section, and the AI keeps the words, so pressing the bead plays the job back. Saying 'recycling done' slides it home. At a glance, everyone can see who has the most beads waiting, and the children can see it too, without a screen.",
  ["ABS rail housing", "Twelve coloured polypropylene beads", "Small motor and lead screw", "Microphone and AI chip on a circuit board"],
  [300, 40, 50],
  "A rail 300 long, 40 wide and 18 tall with a 2.5 wall, a slot 270 x 6 along the top with four name windows, twelve beads of diameter 22 on carriers, and an electronics pod 60 x 40 x 50 at one end.",
  "Borrowed from the abacus: the position of a bead on a rail stores a number without ink, power or memory.",
);
const TOMORROW_HOOK = pushed(
  "Tomorrow Tag Hook",
  "A school-bag hook whose e-ink tag shows each child, the night before, exactly what tomorrow needs: PE kit, library book, form to sign.",
  "Parents forward the school's messages and say anything the teacher mentioned at pick-up. A language model reads it all and keeps only what the child must bring or do tomorrow. Each evening the e-ink tag under that child's hook changes to a short list with pictures, and a small vane on the hook turns to the most important item. The list stays readable with no power, and the child can check it without a phone.",
  ["ABS hook and back plate", "E-ink display tag", "Wi-Fi and AI chip on a circuit board", "Small motor and vane", "Rechargeable battery"],
  [90, 60, 120],
  "A back plate 90 x 14 x 120 with corner radius 8 and a 2.5 wall, a hook 50 long curving up from the middle, an e-ink window 70 x 40 below it and a vane 40 long on a pivot at the top.",
  "Borrowed from weathervanes: a balanced arrow turns by itself to show what is coming, so you know before you step outside.",
);
const WONDER_JAR = pushed(
  "Wonder Jar",
  "A jar on a child's shelf that collects their why-questions during the day and answers one as a bedtime story when its key is wound.",
  "A child lifts the lid and asks a question: 'Why do cats purr?' The jar keeps it, and a small light drops into the glass like a marble. At bedtime, winding the key on the side makes the jar choose one question and answer it as a short spoken story, made for the child's age by a language model. The parent can read every question in the jar's log, which says a lot about what their child is thinking. There is no screen to stare at and no endless stream: one wind, one story.",
  ["Clear PETG jar", "ABS lid and base", "Microphone, speaker and AI chip on a circuit board", "Winding key and LEDs"],
  [100, 100, 150],
  "A jar of diameter 100 and height 150 with a 2.5 wall, a lid of diameter 104 and height 20 holding the microphone, a base of diameter 104 and height 30 holding the speaker, and a winding key 30 long on the side.",
  "Borrowed from music boxes: pins on a turning drum play back a pattern that was set long before, so one wind plays one tune.",
);
const STORY_LOOM = pushed(
  "Story Loom",
  "A wooden base where a child stands character pegs, and the AI weaves a new spoken story from whoever is standing on it.",
  "The base has six holes and the box comes with a dozen wooden pegs: a grandmother, a dragon, a hawker, a robot and more, each with a tag inside. The child stands up to three pegs in the base and pulls the lever, and a language model makes a story with exactly those characters, told aloud in a warm voice. Moving a peg mid-story changes what happens next. New pegs sell as small packs, and the child's own drawings can become pegs too.",
  ["Beech wood base and pegs", "Tag reader coil", "Speaker and AI chip on a circuit board", "Pull lever and rechargeable battery"],
  [220, 80, 40],
  "A base 220 x 80 x 40 with corner radius 10 and a 3 wall, six peg holes of diameter 20 in a row on the top, a pull lever 50 long at one end and a speaker grille on the front.",
  "Borrowed from hand looms: threads lifted in turn let the shuttle pass, so a few simple choices weave a whole cloth.",
);
const READING_FLOAT = pushed(
  "Reading Float",
  "A bookmark clip that listens to a child read aloud, helps with the hard words and raises a little flag at the end of every well-read page.",
  "The clip sits on the top of the page. A speech model on the device follows the child reading aloud, gives the hard words quietly when the child stalls, and raises a small flag when a page is read well, like a float bobbing on a line. The parent gets one line each evening: how many pages, which words were hard. Nothing is recorded or sent.",
  ["Polypropylene clip", "Microphone and AI chip on a circuit board", "Micro servo and flag", "Rechargeable battery"],
  [80, 30, 25],
  "A C-shaped clip 80 x 30 x 25 with a jaw 3 thick, an electronics pod 50 x 25 x 15 on top and a flag 30 tall on a pivot at one end.",
  "Borrowed from fishing floats: a float sits still until something happens below, then bobs, so the signal comes without looking down.",
);
const DIALECT_BRIDGE = pushed(
  "Dialect Bridge",
  "A table speaker with two faces that translates between a grandparent's dialect and a grandchild's English as they talk.",
  "Many grandparents speak Hokkien, Cantonese or Teochew, and many grandchildren speak only English. The bridge sits between them on the table, one face towards each person. Each side lights up when its person speaks, and the AI says the translation from the other side, in a natural voice and at a talking pace, not word by word. It learns family names and nicknames so they are not translated, and it never needs a phone. The point is not a trip abroad: it is dinner at home.",
  ["ABS housing in two parts", "Two microphone arrays", "Two speakers", "AI chip on a circuit board and power cable"],
  [180, 70, 90],
  "A bridge shape 180 long, 70 wide and 90 tall with a 2.5 wall, an arch 100 wide and 40 tall cut under the middle, and a speaker face 60 x 60 with a light strip at each end.",
  "Borrowed from suspension bridges: two towers and the cable between them carry a load across a gap that neither side could cross alone.",
);
const KITCHEN_RELAY = pushed(
  "Kitchen Relay",
  "A counter stand that takes the morning's instructions in English and plays them back to the helper, step by step, in their own language.",
  "Many families leave instructions for a domestic helper in a rush before work. The parent presses the stand and speaks: what to cook, when the children finish school, what to buy. The AI turns it into short steps in Tagalog, Bahasa or Burmese, and the helper taps the stand to hear the next step when ready. The helper can answer in their own language, and the parent hears the reply in English on the way home. Each step drops down the stand's light column like water down a rain chain.",
  ["ABS stand housing", "Microphone and speaker", "AI chip on a circuit board", "LED light column and power cable"],
  [80, 80, 200],
  "A tower 80 x 80 x 200 with corner radius 12 and a 2.5 wall, a column of eight light windows 20 x 8 down the front, a press plate of diameter 50 on top and a speaker grille near the foot.",
  "Borrowed from rain chains: water runs down a chain of small cups in plain sight, one cup at a time, instead of hiding in a pipe.",
);
const MANDARIN_DIAL = pushed(
  "Mandarin Dial",
  "A turning dial on a child's desk that starts a short spoken Mandarin conversation about whichever scene it is turned to.",
  "The dial has eight scenes printed around it: the hawker centre, the MRT, the clinic, a birthday party and more. Turning it to a scene starts a five-minute conversation in Mandarin with an AI voice that plays a character in that place, at the child's level. It slows down, repeats and switches a word to English only when the child is stuck. The parent sees which scenes went well. It is spelling practice turned into a place to visit.",
  ["ABS dial and base", "Rotary encoder", "Microphone, speaker and AI chip on a circuit board", "Rechargeable battery"],
  [120, 120, 50],
  "A disc of diameter 120 and height 50 with a 2.5 wall, a turning ring 15 wide around the top with eight scene windows, a speaker grille of diameter 40 in the centre and a charging port 10 wide.",
  "Borrowed from astrolabes: nested rings turned by hand show the sky for any place and date, so one turn sets the whole scene.",
);

export const EXAMPLE_PLATFORM: Record<ProviderId, PlatformIdea[]> = {
  claude: [ECHO_CARD, TURNTABLE, WONDER_JAR],
  gpt: [PROMISE_KNOT, STORY_LOOM, DIALECT_BRIDGE],
  open: [HANDOVER_BOWL, CHORE_ABACUS, KITCHEN_RELAY],
};

// ---------- Stage 3 (Ideas): the four sample areas, three ideas and one obvious answer each ----------

export const EXAMPLE_BY_INDUSTRY: Record<string, { ideas: PlatformIdea[]; domains: string[]; obvious: BaselineIdea }> = {
  "voice-memory": { ideas: [ECHO_CARD, PROMISE_KNOT, HANDOVER_BOWL], domains: ["Letterpress printing", "Sailors' knots", "Canal locks"], obvious: VOICE_RECORDER },
  "family-organiser": { ideas: [TURNTABLE, CHORE_ABACUS, TOMORROW_HOOK], domains: ["Railway turntables", "The abacus", "Weathervanes"], obvious: FAMILY_DISPLAY },
  "kids-learning": { ideas: [WONDER_JAR, STORY_LOOM, READING_FLOAT], domains: ["Music boxes", "Hand looms", "Fishing floats"], obvious: STORY_SPEAKER },
  language: { ideas: [DIALECT_BRIDGE, KITCHEN_RELAY, MANDARIN_DIAL], domains: ["Suspension bridges", "Rain chains", "Astrolabes"], obvious: TRANSLATOR },
};

/** Scripted "Augment with AI" results, by the name of the idea being improved. Fields left out are kept from the earlier version. */
export const EXAMPLE_AUGMENTS: Record<string, Partial<PlatformIdea> & { name: string; pitch: string; description: string; change: string }> = {
  "Echo Card": {
    name: "Echo Card Duo",
    pitch: "A table puck that listens to a doctor's visit and prints two pocket cards: one for the patient, and one with only the jobs for whoever looks after the medicines.",
    description:
      "Put the puck on the table and press its top when the doctor starts to speak. A speech model on the device turns the talk into text, and a small language model sorts what must be done by who does it. The patient's card says how they should feel and what to watch for. The second card goes to the family member who collects prescriptions and books appointments, with only their jobs and dates. The recording is wiped once both cards are printed, and nothing leaves the home.",
    change: "It now prints a second card for the family member who handles the medicines, so the instructions reach the person who acts on them.",
  },
  "Wonder Jar": {
    name: "Wonder Jar Duet",
    pitch: "A jar on a child's shelf that collects their why-questions and, at bedtime, answers one in a parent's own recorded voice when a parent has answered it, or as an AI story when not.",
    description:
      "A child lifts the lid and asks a question, and a small light drops into the glass. During the day the parent sees the questions on the jar's log and can record their own answer to any of them. At bedtime, winding the key plays one answer: the parent's voice when there is one, otherwise a short story made for the child's age by a language model. Busy parents get to answer the questions that matter to them, even from the office.",
    materials: ["Clear PETG jar", "ABS lid and base", "Microphone, speaker and AI chip on a circuit board", "Winding key, LEDs and Wi-Fi"],
    change: "Parents can now answer a question in their own voice, so the AI fills the gaps instead of replacing them.",
  },
  "Dialect Bridge": {
    name: "Dialect Bridge Keeper",
    pitch: "A two-faced table speaker that translates between a grandparent's dialect and a grandchild's English, and with the family's permission keeps the grandparent's stories as a family recording.",
    description:
      "The bridge sits between grandparent and grandchild, one face towards each, and translates as they talk. When the grandparent tells a story about the old kampong or their first job, the grandchild can press the top of the bridge to keep it. The AI saves the story in both the dialect and English, with names and places kept as they were said. Over a year the family builds a spoken archive that would otherwise be lost with the dialect.",
    change: "It now keeps the stories worth keeping, in both languages, so the device saves the dialect as well as bridging it.",
  },
};
