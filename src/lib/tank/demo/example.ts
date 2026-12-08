// The scripted example: what SAMPLE MODE returns for the example brief (an adult child who wants to
// know, from afar, that an elderly parent living alone is having a normal day).
// Hand-written so the sample shows the real pattern the platform is about:
// - Asked plainly, every model lands on the same few products: a check-in speaker, a motion sensor
//   hub, a pill reminder. These are the "obvious answers" (the baseline).
// - With a what-if card, a persona and a forced distant analogy, the ideas spread out.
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
  { id: "ex-goal", kind: "goal", title: "Change the goal", text: "Stop trying to detect an emergency. Make an ordinary, uneventful day visible at a glance, so that good news travels as easily as bad.", source: "deck" },
  { id: "ex-constraint", kind: "constraint", title: "Ignore a usual constraint", text: "A device like this does not have to watch the person. Let it watch one thing the person uses every day instead: a kettle, a tap, a door, a switch.", source: "deck" },
  { id: "ex-environment", kind: "environment", title: "Use it somewhere absurd", text: "Design it for a polar hut where one person winters alone and the radio works for five minutes a day, then bring what survives back to the flat.", source: "deck" },
  { id: "ex-borrow", kind: "borrow", title: "Borrow from an unrelated field", text: "Steal the working principle of an instrument that shows the state of something far away without a screen: a tide gauge, a railway signal, a ship's telegraph.", source: "deck" },
];

/** The wild-card personas for the example brief. */
export const EXAMPLE_PERSONAS: Persona[] = [
  { id: "ex-keeper", name: "A lighthouse keeper in 1890", world: "A rock lighthouse, alone for weeks", lens: "Everything must run unattended for months and tell the mainland one thing only, readable from far away: the light is still burning.", source: "deck" },
  { id: "ex-engineer", name: "A Star Trek engineer", world: "The engine room of a starship", lens: "Treats the home as a ship: every routine has a normal reading, a drift from normal is reported long before any alarm, and nothing fails silently.", source: "deck" },
  { id: "ex-toymaker", name: "A 1920s toymaker", world: "A tin-toy workshop before plastic", lens: "The mechanism should be visible and delightful. A grandchild should understand what it is saying just by watching it move.", source: "deck" },
];

// ---------- the obvious answers ----------

const SPEAKER = plain(
  "CareNest Check-In Speaker",
  "A smart speaker that checks in on an elderly parent by voice each day and alerts the family if there is no answer.",
  "A compact smart speaker sits in the living room. Its on-device voice assistant asks the parent how they are each morning and evening. A microphone listens for the reply, and if nobody answers the family gets an alert on a phone app. It also plays reminders and can call a family member by voice.",
  ["ABS plastic housing", "Fabric speaker grille", "Circuit board with microphone and speaker"],
  [100, 100, 120],
  "A cylinder of diameter 100 and height 120 with a 2.5 wall, a fabric grille around the lower 80, a light ring 6 tall under the top face and a cable notch 12 wide at the back.",
);
const MOTION_HUB = plain(
  "HomeSense Motion Hub",
  "A hub with three motion sensors that learns daily activity and alerts the family when there is none.",
  "A small hub plugs in near the router and three battery motion sensors go in the kitchen, living room and hallway. On-device AI learns the normal pattern of movement. If there is no motion for an unusual length of time, the family gets an alert on a phone app.",
  ["ABS plastic housings", "Three passive infrared motion sensors", "Circuit board"],
  [110, 110, 35],
  "A rounded square box 110 x 110 x 35 with a 2.5 wall, corner radius 16, a status light window 8 across and a cable notch 12 wide. Three sensor pods 45 x 45 x 25.",
);
const PILL_DISPENSER = plain(
  "PillPal Smart Dispenser",
  "A smart pill dispenser for the kitchen counter that reminds a parent to take their medicine and tells the family when a dose is missed.",
  "A round dispenser with a tray of fourteen compartments turns to the next dose at the set time and sounds a reminder. A lid sensor records whether the dose was taken, and on-device AI learns the usual times. A missed dose sends an alert to the family's phone app.",
  ["ABS plastic housing", "Clear polycarbonate lid", "Small motor and circuit board"],
  [180, 180, 60],
  "A disc of diameter 180 and height 60 with a 2.5 wall, a turning tray of fourteen compartments inside, a dispensing window 30 wide in the lid and a button of diameter 20.",
);
const FALL_PUCK = plain(
  "Fall Alert Puck",
  "A wall puck for the bathroom that detects a fall and alerts the family.",
  "A round puck is fixed to the bathroom wall. A radar motion sensor and on-device AI detect when a person falls and does not get up. The puck sounds a reminder to respond, and if there is no answer it sends an alert to the family's phone app.",
  ["Plastic housing", "Radar motion sensor", "Circuit board"],
  [90, 90, 30],
  "A disc of diameter 90 and height 30 with a 2.5 wall, a status light window in the centre and two screw holes in the back plate.",
);
const SMART_PLUG = plain(
  "PlugWatch Smart Plug",
  "A smart plug that tracks how much power the parent's appliances use and alerts the family when a day looks unusual.",
  "A plug-through adapter goes between the wall socket and an appliance such as the television. It measures the power drawn, and AI learns the usual pattern of use. When an appliance is not used at its normal time, the family gets an alert on a phone app.",
  ["ABS plastic housing", "Current sensor", "Circuit board with relay"],
  [60, 60, 45],
  "A block 60 x 60 x 45 with corner radius 8 and a 2.5 wall, a socket face on the front, plug pins on the back and a status light window 6 across.",
);

/** A near-copy of an obvious answer, as another model lane would word it. Asked plainly, the lanes agree. */
const copyOf = (base: BaselineIdea, name: string, pitch: string, scale: number): BaselineIdea => ({
  ...base,
  name,
  pitch,
  length_mm: Math.round(base.length_mm * scale),
  width_mm: Math.round(base.width_mm * scale),
  height_mm: Math.round(base.height_mm * scale),
});

export const EXAMPLE_BASELINE: Record<ProviderId, BaselineIdea[]> = {
  claude: [SPEAKER, MOTION_HUB, PILL_DISPENSER],
  gpt: [
    copyOf(SPEAKER, "CareVoice Smart Check-In Speaker", "A smart speaker that checks in on seniors every day and notifies the family if they do not respond.", 1.05),
    copyOf(MOTION_HUB, "SafeHome Motion Sensor Kit", "A kit of motion sensors and a hub that tracks daily activity and alerts the family when something is unusual.", 0.95),
    copyOf(PILL_DISPENSER, "MediMind Pill Reminder", "A smart pill reminder that tells seniors when to take their pills and tells the family if a dose goes unanswered.", 0.9),
  ],
  open: [
    copyOf(SPEAKER, "Smart Check-In Speaker", "A smart speaker that checks in on an elderly parent every day.", 0.95),
    copyOf(MOTION_HUB, "Smart Motion Sensor Hub", "A hub with motion sensors that alerts the family when there is no activity.", 0.9),
    FALL_PUCK,
  ],
};

// ---------- the ideas pushed away from the average ----------

const KETTLE_KEEL = pushed(
  "Kettle Keel",
  "A weighing coaster for the kettle that learns the rhythm of a parent's tea and sends one line each evening: a normal day, a quiet day or nothing yet.",
  "The kettle stands on a low, heavy disc with a load cell under its plate. Every lift, pour and refill changes the weight, and a small model on the device learns the household's own pattern: when the first cup is made, how many follow and how full the kettle is filled. Each evening it scores the day against that pattern and sends one line to the adult child's phone over the home Wi-Fi. Nothing watches the person, only the kettle, and there is no camera, microphone or wearable.",
  ["Polypropylene housing in two parts", "Load cell and circuit board", "Silicone top mat"],
  [160, 160, 24],
  "A disc of diameter 160 and height 24 with a 3 wall: a base shell with a load cell seat 80 x 13 x 13 in the centre, a floating top plate of diameter 150 and thickness 4, and a cable notch 12 wide at the back.",
  "Borrowed from self-righting buoys: how a buoy sits in the water shows how it is loaded, so the weight itself is the reading.",
);
const MUSIC_BOX = pushed(
  "Routine Music Box",
  "A small music box for the adult child's shelf that plays the parent's day back as a short tune each evening, so a missing note is heard at once.",
  "A plug-through sensor on the socket of the parent's television and rice cooker measures the current each appliance draws. A model on the sensor learns the usual order and timing of the day and reduces it to eight events. Each evening it sends those eight values to the paired box, where a small motor sets eight pins on a drum and turns it once against a steel comb. A normal day is always the same tune. A late or missing note means a routine slipped, and the family hears it without opening an app.",
  ["ABS housing", "Steel comb and pinned drum", "Small motor and circuit board", "Plug-through current sensor"],
  [110, 80, 60],
  "A box 110 x 80 x 60 with a 2.5 wall and corner radius 8, a clear window 60 x 30 in the top over the drum, a sound slot 50 x 4 in one side and a cable notch 12 wide. The plug-through sensor is a block 60 x 60 x 45.",
  "Borrowed from music boxes: pins on a turning drum pluck tuned teeth, so a pattern of bumps becomes a tune.",
);
const CURTAIN_SUNDIAL = pushed(
  "Curtain Sundial",
  "A wall plate with a fin and a ring of light sensors that reads the day from daylight, lamps and television glow, with no camera.",
  "Eight light sensors sit in a ring around a fixed fin on a plate in the living room. The fin's shadow tells the sensors where light is coming from, so a model on the device can tell curtains opening from a lamp switched on from a television flickering. It learns when each normally happens and scores the day. The adult child receives one line each evening, and eight spots of light are far too coarse to be a picture.",
  ["Polypropylene plate and fin", "Eight light sensors on a ring board", "Adhesive wall pad"],
  [120, 120, 40],
  "A disc of diameter 120 and thickness 14 with a 2.5 wall and a triangular fin 26 tall, 4 thick and 44 long at the centre. Eight sensor windows of diameter 6 on a circle of diameter 90, and a keyhole slot in the back.",
  "Borrowed from sundials: a fixed fin and a marked surface turn moving light into a reading, with no moving parts.",
);
const PIPE_CLIP = pushed(
  "Pipe Thread Clip",
  "A clip for the kitchen water pipe that feels every tap, flush and shower through the metal and learns what a normal day of water looks like.",
  "Water running anywhere in a flat makes the supply pipe tremble. The clip holds an accelerometer against the pipe under the kitchen sink, and a model on the device learns to tell a tap from a flush from a shower by the vibration alone. It builds the parent's usual pattern over two weeks, then scores each day and sends one line to the adult child's phone. One clip covers the whole flat, like the single thread that tells a spider where to look.",
  ["Glass-filled nylon clip", "Accelerometer and circuit board", "Silicone pipe pad", "Coin cell holder"],
  [70, 45, 40],
  "A C-shaped clip 70 x 45 x 40 with a pipe channel of diameter 22 and a sprung jaw 3 thick, and a sealed electronics pod 40 x 30 x 16 on its back with a 2 wall.",
  "Borrowed from spider webs: one signal thread carries every tremor in the web to the spider, so it knows where to look without watching.",
);
const DAY_ABACUS = pushed(
  "Day Abacus",
  "A rail of five beads for the adult child's desk that slide across one by one as the parent's day reaches its usual landmarks.",
  "A radar presence sensor in the parent's hallway senses movement between rooms without a camera. A model on the sensor learns five landmarks of the parent's own day: up, breakfast, out, back and bed. As each one happens, a motor in the paired rail slides a bead from left to right. The position of the beads is the message, readable at a glance from across the room, and a bead still on the left at its usual hour is the only alert.",
  ["ABS rail housing", "Five polypropylene beads", "Small motor and lead screw", "Radar presence sensor in a wall puck"],
  [220, 40, 50],
  "A rail 220 long, 40 wide and 18 tall with a 2.5 wall and a slot 190 x 6 along the top. Five beads of diameter 28 ride in the slot on carriers. The sensor is a wall puck of diameter 70 and height 24.",
  "Borrowed from the abacus: the position of a bead on a rail stores a number without ink, power or memory.",
);
const SHOWER_PINECONE = pushed(
  "Shower Pinecone",
  "A vented puck for the bathroom ceiling that reads steam and warmth to learn when a shower starts, ends and takes longer than it should.",
  "A humidity and temperature sensor sits behind a ring of overlapping slats, like the scales of a pine cone, which shed drips and let air through. A model on the device learns the parent's usual shower: the time of day, how long the steam lasts and how quickly the room clears. A shower that starts and does not end, or does not happen for two days, changes the one line the adult child receives each evening. There is no camera and no microphone in the one room where neither would be accepted.",
  ["Polypropylene housing with moulded slats", "Humidity and temperature sensor", "Circuit board with coin cell", "Adhesive ceiling pad"],
  [80, 80, 45],
  "A dome of diameter 80 and height 45 with a 2 wall, built as four stepped rings of slats that overlap by 4, on a flat mounting plate of diameter 80 and thickness 3.",
  "Borrowed from pine cones: scales open in dry air and close in damp air by themselves, so the cone is its own humidity gauge.",
);
const SIGNAL_POST = pushed(
  "Day Signal Post",
  "A small signal post for the adult child's shelf that raises its arm when the parent's morning has started and drops it when it has not.",
  "A coarse heat sensor of 64 pixels by the parent's kitchen door senses a warm body passing, and is far too coarse to show a face. A model on the sensor learns when the morning normally begins and how the day usually moves between rooms. It sends one of two states to the paired post, where a small motor raises the arm for a normal day and lets it fall to level when the day is late or too quiet. It is read like an old railway signal, from across the room, with no words and no screen.",
  ["ABS post and base", "Pivoting signal arm", "Small motor and circuit board", "Heat sensor in a wall puck"],
  [90, 70, 160],
  "A base 90 x 70 x 22 with a 2.5 wall and corner radius 8, a post 14 square and 160 tall, and a signal arm 60 long, 12 wide and 3 thick on a pivot near the top. The sensor is a wall puck of diameter 60 and height 22.",
  "Borrowed from railway semaphore signals: the position of an arm tells the driver the state of the line, with no words.",
);
const FRIDGE_TAG = pushed(
  "Two-Touch Fridge Tag",
  "A magnetic tag for the fridge door that learns mealtimes from the door's swing and only raises a concern when two signs agree.",
  "The tag sticks to the fridge door with a magnet. An accelerometer feels the door open and close, and a temperature sensor notices how long it stays open. A model on the device learns the parent's meal rhythm. Like a flytrap that shuts only on the second touch, it never reports on one missed sign: a late breakfast alone is nothing, but a late breakfast and no lunch changes the one line the adult child receives. False alarms are what make families switch these devices off.",
  ["Polypropylene housing in two lobes", "Accelerometer and temperature sensor", "Circuit board with coin cell", "Ferrite magnet"],
  [90, 50, 14],
  "A flat tag 90 x 50 x 14 made of two rounded lobes of diameter 50 joined by a waist 30 wide, with a 2 wall, a magnet pocket of diameter 20 in the back and a coin cell door of diameter 24.",
  "Borrowed from Venus flytraps: the trap shuts only when a trigger hair is touched twice, so nothing is wasted on a false alarm.",
);
const WEATHER_GLASS = pushed(
  "Hall Weather Glass",
  "A wall gauge that listens for the sounds of an ordinary day and shows them as a level that rises towards evening.",
  "A microphone feeds a small sound model that runs on the device and recognises a kettle, a tap, a door, a television and footsteps. No audio is stored or sent. Each recognised sound lifts a marker a little way up a clear tube, like the level in a weather glass, so the parent's day can be read from the height of the marker. The adult child receives the level as one number each evening, and a level that stays low for the time of day is the alert.",
  ["ABS back plate", "Clear polycarbonate tube", "Microphone and circuit board", "Small motor and marker"],
  [60, 40, 180],
  "A back plate 60 x 14 x 180 with corner radius 8 and a 2.5 wall, a clear tube of diameter 22 and height 150 on its face, a marker of diameter 16 inside the tube, and an electronics pod 60 x 40 x 30 at the foot.",
  "Borrowed from weather glasses: the weather is read from the level of water in a spout, so a level stands in for something you cannot see.",
);
const RICE_DOCK = pushed(
  "Rice Scoop Dock",
  "A dock for the rice scoop that weighs each scoop as it is put back and learns how much the parent is cooking, and eating, from week to week.",
  "The rice scoop hangs on a small dock inside the rice bin lid. A load cell in the dock weighs the grains left clinging to the scoop and counts how many times it is lifted, and a model on the device learns the parent's usual portions. Appetite fading over a fortnight is one of the earliest signs that something is wrong, and it never shows up in a phone call. The adult child receives one line each evening and a slow trend each month.",
  ["Polypropylene dock and scoop", "Miniature load cell and circuit board", "Coin cell holder"],
  [120, 50, 45],
  "A hook-shaped dock 120 long, 50 wide and 45 tall with a 2.5 wall, a cradle of radius 20 for the scoop handle, a load cell seat 30 x 10 x 8 under the cradle and a clip 3 thick for the bin rim.",
  "Borrowed from steelyard balances: one small weight on a beam stands in for the mass of the whole load, so a little measurement tells a big story.",
);
const GAIT_MAT = pushed(
  "Gait Mat Strip",
  "A thin strip under the bathroom doormat that learns the rhythm of a parent's footsteps and notices them slowing weeks before a fall.",
  "A row of pressure sensors in a flat strip sits under the mat at the bathroom door. Each crossing gives a pattern of steps, and a model on the device learns the parent's own stride, speed and balance from side to side. A shuffle that grows over a month, or a night with many more crossings than usual, changes the one line the adult child receives. It measures the walk, not the person, and the parent never sees or touches it.",
  ["Polyurethane strip housing", "Eight thin-film pressure sensors", "Circuit board with coin cell"],
  [600, 60, 8],
  "A flat strip 600 long, 60 wide and 8 thick with tapered edges 15 wide and corner radius 10, eight sensor pockets of diameter 30 along its length and an electronics pod 60 x 40 x 8 at one end.",
  "Borrowed from seismographs: a quiet line that records every tremor shows a slow change long before anything breaks.",
);
const SOAP_SCALE = pushed(
  "Soap Dish Scale",
  "A soap dish that weighs the bar every time it is put down, and so knows whether the morning wash and the evening wash happened.",
  "The soap rests on a draining dish with a load cell under it. Each wash lifts the bar and puts it back a little lighter and wetter, and a model on the device learns the parent's own pattern of washes through the day. A day with no wash, or a bar left on the floor of the shower, changes the one line the adult child receives each evening. It is the last object anyone would think to unplug.",
  ["Polypropylene dish with drain ribs", "Sealed load cell and circuit board", "Silicone feet"],
  [130, 95, 30],
  "A rounded rectangular dish 130 x 95 x 30 with corner radius 20 and a 2.5 wall, six drain ribs 3 tall across the top, a sealed base pod 90 x 60 x 14 for the load cell and a drain spout 12 wide at one end.",
  "Borrowed from tide gauges: a float in a still well turns the coming and going of the sea into one clean line.",
);

export const EXAMPLE_PLATFORM: Record<ProviderId, PlatformIdea[]> = {
  claude: [KETTLE_KEEL, MUSIC_BOX, CURTAIN_SUNDIAL],
  gpt: [PIPE_CLIP, DAY_ABACUS, SHOWER_PINECONE],
  open: [SIGNAL_POST, FRIDGE_TAG, WEATHER_GLASS],
};

// ---------- Stage 3 (Ideas): the four sample areas, three ideas and one obvious answer each ----------

export const EXAMPLE_BY_INDUSTRY: Record<string, { ideas: PlatformIdea[]; domains: string[]; obvious: BaselineIdea }> = {
  "elder-care": { ideas: [DAY_ABACUS, SIGNAL_POST, WEATHER_GLASS], domains: ["The abacus", "Railway signalling", "Weather glasses"], obvious: SPEAKER },
  kitchen: { ideas: [KETTLE_KEEL, FRIDGE_TAG, RICE_DOCK], domains: ["Self-righting buoys", "Venus flytraps", "Steelyard balances"], obvious: PILL_DISPENSER },
  bathroom: { ideas: [SHOWER_PINECONE, GAIT_MAT, SOAP_SCALE], domains: ["Pine cones", "Sand timers", "Fishing floats"], obvious: FALL_PUCK },
  energy: { ideas: [MUSIC_BOX, PIPE_CLIP, CURTAIN_SUNDIAL], domains: ["Music boxes", "Spider webs", "Sundials"], obvious: SMART_PLUG },
};

/** Scripted "Augment with AI" results, by the name of the idea being improved. Fields left out are kept from the earlier version. */
export const EXAMPLE_AUGMENTS: Record<string, Partial<PlatformIdea> & { name: string; pitch: string; description: string; change: string }> = {
  "Kettle Keel": {
    name: "Kettle Keel Pair",
    pitch: "A weighing coaster for the parent's kettle, paired with a second coaster that warms gently under the adult child's own mug when the first cup of the day has been made.",
    description:
      "The parent's kettle stands on a low disc with a load cell under its plate, and a small model on the device learns the household's own rhythm of tea. The adult child keeps a matching coaster on their desk. When the parent's first cup is made, the second coaster warms for a few minutes, so the news arrives as a warm mug and not as a notification. A day with no first cup by the usual hour leaves the coaster cold and sends one line to the phone. Nothing watches the person, only the kettle.",
    materials: ["Polypropylene housings in two parts", "Load cell and circuit board", "Low-power heating film", "Silicone top mats"],
    change: "The daily message now arrives as warmth under the adult child's own mug, so good news is felt without opening a phone.",
  },
  "Day Abacus": {
    name: "Day Abacus Duet",
    pitch: "A rail of five beads that slide across as the parent's day reaches its landmarks, with a sixth bead the adult child slides by hand to say they are thinking of them.",
    description:
      "A radar presence sensor in the parent's hallway senses movement between rooms without a camera, and a model on the sensor learns five landmarks of the parent's own day. As each one happens, a motor in the paired rail on the adult child's desk slides a bead from left to right. A sixth bead works the other way: when the adult child slides it, a small light on the parent's wall puck glows until bedtime. The rail now carries reassurance in both directions, and the parent gets something back for being sensed.",
    materials: ["ABS rail housing", "Six polypropylene beads", "Small motor and lead screw", "Radar presence sensor and light in a wall puck"],
    change: "A sixth, hand-moved bead sends a signal back to the parent, so the device is a conversation and not only a monitor.",
  },
  "Shower Pinecone": {
    name: "Steam Pinecone",
    pitch: "A vented puck for the bathroom ceiling that reads steam to follow each shower, and opens its own scales to clear the room when the air stays damp too long.",
    description:
      "A humidity and temperature sensor sits behind a ring of overlapping slats, and a model on the device learns the parent's usual shower: the time of day, how long the steam lasts and how quickly the room clears. The slats are now moved by a strip that swells in damp air, so the puck opens wide when the room is slow to dry and the floor is likely to be slippery. A shower that starts and does not end changes the one line the adult child receives each evening. There is still no camera and no microphone.",
    change: "The scales now move by themselves to dry the room faster, so the device lowers the risk of a slip as well as reporting on the day.",
  },
};
