// Stage 3 (Ideas): the "industries" an idea can be made for. Here an industry is an area of home
// life that an AI-native device could serve. A session shows four at a time, picked to fit the
// brief (src/lib/tank/ideaBoard.ts); "Shuffle industries" swaps in four others.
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
  i("elder-care", "Looking after elderly relatives", "Knowing an older relative is safe and well, without watching them.", "HeartHandshake", "elderly parent parents grandparent senior seniors ageing aging alone carer caring relative", "Check-In Speaker", ["armchair", "hallway", "front door"]),
  i("kitchen", "Kitchen and cooking", "Preparing, cooking and storing food, and the routines around meals.", "CookingPot", "kitchen cook cooking meal meals food kettle fridge stove tea breakfast", "Smart Kitchen Scale", ["kettle", "fridge door", "cupboard"]),
  i("bathroom", "Bathroom", "Washing, bathing and the room where most falls at home happen.", "Bath", "bathroom shower bath toilet wash fall falls slip steam", "Smart Bathroom Scale", ["shower", "towel rail", "basin"]),
  i("energy", "Energy and utilities", "Power, water and light: what the home uses, and when.", "Zap", "energy power electricity socket plug water bill utility utilities appliance light routine", "Smart Plug", ["wall socket", "water pipe", "light switch"]),
  i("sleep", "Sleep", "Falling asleep, staying asleep and waking well.", "BedDouble", "sleep asleep bed bedroom night wake waking nap tired insomnia", "Sleep Tracker Pad", ["bedside table", "bed frame", "curtain"]),
  i("child-safety", "Child safety", "Keeping babies and young children safe at home.", "Baby", "child children baby toddler toddlers kid kids nursery cot infant", "Smart Baby Monitor", ["cot", "stair gate", "drawer"]),
  i("pets", "Pets", "Feeding, exercising and understanding animals that share the home.", "PawPrint", "pet pets dog dogs cat cats animal litter leash", "Smart Pet Feeder", ["food bowl", "pet bed", "back door"]),
  i("security", "Security and access", "Who comes and goes, and what is locked, open or left on.", "KeyRound", "security lock door doors key keys entry visitor delivery parcel burglar intruder", "Smart Doorbell", ["front door", "letterbox", "window latch"]),
  i("cleaning", "Cleaning", "Keeping floors, surfaces and clutter under control.", "SprayCan", "clean cleaning dust floor mess tidy vacuum mop clutter", "Robot Vacuum", ["broom cupboard", "doormat", "worktop"]),
  i("air-water", "Air and water", "The air people breathe and the water they drink at home.", "Droplets", "air water humidity humid damp mould mold haze filter tap drink ventilation", "Smart Air Purifier", ["window", "kitchen tap", "ceiling vent"]),
  i("fitness", "Fitness and recovery", "Exercise, stretching and recovering at home.", "Dumbbell", "fitness exercise workout gym yoga stretch recovery physio strength posture", "Smart Fitness Mirror", ["exercise mat", "door frame", "water bottle"]),
  i("home-office", "Home office", "Working, studying and concentrating at home.", "Laptop", "office work working desk study studying remote focus meeting meetings homework", "Smart Desk Lamp", ["desk", "chair", "bookshelf"]),
  i("accessibility", "Accessibility", "Making the home easier to use for people with limited sight, hearing, grip or movement.", "Accessibility", "accessibility disabled disability wheelchair blind deaf hearing sight mobility grip arthritis", "Voice Remote", ["door handle", "light switch", "handrail"]),
  i("laundry", "Laundry", "Washing, drying and looking after clothes.", "WashingMachine", "laundry clothes washing drying dryer iron ironing wardrobe", "Smart Laundry Sensor", ["washing machine", "drying rack", "wardrobe rail"]),
  i("health", "Health at home", "Medicine, measurements and small signs of illness, between visits to a doctor.", "HeartPulse", "health medicine medication pill pills blood pressure illness doctor clinic chronic", "Smart Pill Dispenser", ["medicine cabinet", "bedside table", "mirror"]),
  i("living-room", "Living room and family time", "Where the household rests, talks and spends time together.", "Sofa", "family living television tv sofa lonely loneliness together company call calls visit", "Smart Photo Frame", ["sofa", "television", "coffee table"]),
];

export const industryById = (id: string | null | undefined) => INDUSTRIES.find((x) => x.id === id) ?? null;
/** The four areas shown first for the example brief, in screen order. They match the hand-written sample ideas. */
export const EXAMPLE_INDUSTRY_IDS = ["elder-care", "kitchen", "bathroom", "energy"];
export const INDUSTRIES_SHOWN = 4;
export const IDEAS_PER_INDUSTRY = 3;
