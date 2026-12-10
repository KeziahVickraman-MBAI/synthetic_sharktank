// Stage 2 (Play): the wild-card personas that demo mode draws from.
//
// Eccentric characters from worlds far away from any product brief (the build prompt's examples:
// a Star Trek engineer, a 1920s toymaker). A draw is three personas from three different realms.
// Each lens is generic on purpose: it says what this character would insist on for ANY product,
// so it reads well next to any brief. Kinds of people (or creatures), never real named individuals.

export const PERSONA_REALMS = ["history", "fiction", "craft", "sport", "science", "nature"] as const;
export type PersonaRealm = (typeof PERSONA_REALMS)[number];

export interface DeckPersona {
  key: string;
  realm: PersonaRealm;
  name: string;
  world: string;
  lens: string;
}

export const PERSONA_DECK: DeckPersona[] = [
  // ---------- History ----------
  { key: "keeper", realm: "history", name: "A lighthouse keeper in 1890", world: "A rock lighthouse, alone for weeks", lens: "Everything must run unattended for a week, be readable from across a dark room, and survive salt, storms and clumsy hands." },
  { key: "toymaker", realm: "history", name: "A 1920s toymaker", world: "A tin-toy workshop before plastic", lens: "The mechanism should be visible and delightful. A child should understand how it works just by watching it move." },
  { key: "mason", realm: "history", name: "A medieval cathedral mason", world: "A building site in 1250 that will outlive him", lens: "Builds for people who will not be born for two hundred years. Wants it to carry weight honestly, age well, and hide one small joke in the stonework." },
  { key: "signalman", realm: "history", name: "A Victorian railway signalman", world: "A signal box on a busy junction, 1880", lens: "Nothing may be left to memory or luck. Every state must show itself at a glance, and when something breaks it must break towards safety." },
  { key: "trader", realm: "history", name: "A Silk Road caravan trader", world: "The road from Samarkand, around 1300", lens: "It has to survive a year on a camel, be mended at any roadside, and be worth more at the far end than it weighed on the way." },
  { key: "shipscook", realm: "history", name: "A ship's cook in Nelson's navy", world: "A rolling galley below deck, 1805", lens: "Everything is lashed down, used one-handed and cleaned with seawater. If it cannot cope with a storm and four hundred hungry sailors, it goes overboard." },
  { key: "teamaster", realm: "history", name: "An Edo-period tea master", world: "A small tea room in Kyoto, 1750", lens: "Strips away everything until only the gesture is left. Every movement of the hand should be slow, exact and worth watching." },

  // ---------- Fiction ----------
  { key: "engineer", realm: "fiction", name: "A Star Trek engineer", world: "The engine room of a starship", lens: "Treats every object as part of the crew: its condition should be readable at a glance, every part swappable, and nothing allowed to fail silently." },
  { key: "hobbit", realm: "fiction", name: "A hobbit quartermaster", world: "A well-stocked pantry under a hill", lens: "Comfort comes first. It must be pleasant to hold, easy to hang on a peg, and ready in time for second breakfast." },
  { key: "apprentice", realm: "fiction", name: "A wizard's reluctant apprentice", world: "A draughty tower full of things that should not be touched", lens: "Assumes the object has a will of its own. Wants to know what it does when nobody is looking, and how to ask it politely to stop." },
  { key: "colonist", realm: "fiction", name: "A Martian colonist in 2140", world: "A pressurised greenhouse on Mars", lens: "Nothing arrives from Earth for two years, so everything must be printable on site, repairable with a spoon and useful in three different ways." },
  { key: "detective", realm: "fiction", name: "A detective from a rainy noir film", world: "A city of wet streets and unreliable witnesses", lens: "Trusts nothing that cannot be checked. The object should leave clues: you should be able to tell what happened to it, and when, just by looking." },
  { key: "housekeeper", realm: "fiction", name: "A fairy-tale giant's housekeeper", world: "A kitchen where the spoons are the size of oars", lens: "Everything is the wrong size, and that is the point. Asks what the product would be if it were ten times bigger, or small enough to lose in a pocket." },
  { key: "valet", realm: "fiction", name: "A time traveller's valet", world: "A wardrobe that opens onto any century", lens: "Packs for every era at once. It must look at home in a Roman villa and on a space station, and need no explaining in either." },

  // ---------- Craft ----------
  { key: "glassblower", realm: "craft", name: "A Venetian glassblower", world: "A furnace workshop on the island of Murano", lens: "Shapes are made by breath, gravity and timing, never by force. Wants one flowing form with no joins, made in a single heat." },
  { key: "watchmaker", realm: "craft", name: "A Swiss watchmaker", world: "A quiet bench under a north-facing window", lens: "Everything is smaller, finer and more exact than you think it needs to be. Energy is stored, rationed and never wasted." },
  { key: "sushi", realm: "craft", name: "A master sushi chef", world: "A ten-seat counter in Tokyo", lens: "Removes every step and every ingredient that does not earn its place. What is left must be perfect, and served at exactly the right moment." },
  { key: "puppeteer", realm: "craft", name: "A puppet maker", world: "A travelling marionette theatre", lens: "Wants it to move, and to look alive when it does. Every joint should show its character and every string its purpose." },
  { key: "saddler", realm: "craft", name: "A saddle maker", world: "A leather workshop in the Pyrenees", lens: "It is made to fit one body and then improve for forty years. Where it touches skin it must be soft, and where it takes strain, stitched twice." },
  { key: "propbuilder", realm: "craft", name: "A stage magician's prop builder", world: "A back-street workshop full of false bottoms", lens: "The audience must never see how it works. Wants a secret compartment, a moment of surprise and a mechanism that cannot jam on the night." },

  // ---------- Sport ----------
  { key: "pitmechanic", realm: "sport", name: "A Formula One pit mechanic", world: "A pit lane, two seconds at a time", lens: "Every action is rehearsed until it takes no thought. One tool for one job, one hand in one place, and nothing that can be fitted the wrong way round." },
  { key: "surfer", realm: "sport", name: "A big-wave surfer", world: "The cold reefs of Nazaré", lens: "Works with forces far stronger than she is, never against them. Wants it to float, to shed water, and to come back up by itself." },
  { key: "guide", realm: "sport", name: "A mountaineering guide", world: "A hut at 3,000 metres before dawn", lens: "Counts every gram and trusts nothing that has only one way of holding. It must work with numb fingers, in the dark, the first time." },
  { key: "referee", realm: "sport", name: "A sumo referee", world: "A clay ring in Tokyo", lens: "Ceremony matters as much as the result. Every use should begin and end with a small, exact ritual that everyone watching understands." },
  { key: "catcher", realm: "sport", name: "A circus trapeze catcher", world: "Twelve metres above the sawdust", lens: "Timing is everything and hands are full. It has to be caught, used and released in one swing, with no second chance." },
  { key: "pacemaker", realm: "sport", name: "A marathon pacemaker", world: "Kilometre thirty of forty-two", lens: "Thinks in steady rhythm, not in bursts. Wants the product to set a pace, keep it for hours and tell you gently when you drift." },

  // ---------- Science ----------
  { key: "pilot", realm: "science", name: "A deep-sea submersible pilot", world: "A titanium sphere four kilometres down", lens: "Outside is dark, cold and crushing, so every control must be found by touch and nothing may leak. Asks what the product does when the lights go out." },
  { key: "glaciologist", realm: "science", name: "An Antarctic glaciologist", world: "A tent on the ice sheet at minus thirty", lens: "Everything is used wearing three pairs of gloves, and plastic snaps in the cold. Wants it simple, bright orange and impossible to lose in snow." },
  { key: "volcanologist", realm: "science", name: "A volcanologist", world: "The rim of an active crater", lens: "Reads tiny warning signs before big events. Wants the product to show small changes early, long before anything goes wrong." },
  { key: "navigator", realm: "science", name: "A space-probe navigator", world: "A mission control desk at three in the morning", lens: "Can never touch the thing she is steering. Everything must report its own state from far away, and recover by itself after a bad day." },
  { key: "ornithologist", realm: "science", name: "A field ornithologist", world: "A hide in a reed bed at dawn", lens: "Sits still for hours so as not to disturb anything. The product should be silent, patient and almost invisible until the moment it is needed." },
  { key: "crashtester", realm: "science", name: "A crash-test engineer", world: "A laboratory of dummies and high-speed cameras", lens: "Assumes the worst will happen and films it. Asks how the product fails, which part breaks first, and how to make that the safest part." },

  // ---------- Nature ----------
  { key: "octopus", realm: "nature", name: "A giant Pacific octopus", world: "A rocky den in a cold kelp forest", lens: "Has eight arms, no bones and endless curiosity. Would squeeze the product through a gap the size of a coin, then take it apart to see what is inside." },
  { key: "beaver", realm: "nature", name: "A beaver engineer", world: "A dam on a northern river", lens: "Builds with whatever floats past and repairs every night. Thinks any product should be made from local scraps and fixed by its owner before breakfast." },
  { key: "bee", realm: "nature", name: "A honeybee scout", world: "A hive of forty thousand sisters", lens: "Never decides alone. Wants the product to help many small users agree, and to be built from one simple shape repeated." },
  { key: "tern", realm: "nature", name: "An Arctic tern", world: "A yearly flight from pole to pole", lens: "Travels seventy thousand kilometres a year carrying nothing. Asks why the product needs to weigh anything at all, or stay in one place." },
  { key: "hermitcrab", realm: "nature", name: "A hermit crab", world: "A tide pool with a housing shortage", lens: "Lives in borrowed shells and moves house when it grows. Thinks the product should be second-hand from the start, and easy to pass on." },
  { key: "bowerbird", realm: "nature", name: "A bowerbird", world: "A forest clearing in New Guinea", lens: "Collects only blue things and arranges them for effect. Believes the product's first job is to be noticed and admired; working comes second." },
  { key: "spider", realm: "nature", name: "An orb-web spider", world: "A garden hedge at dawn", lens: "Builds a new structure every day from almost nothing, then eats it and starts again. Wants the product light, strong, temporary and rebuilt often." },
];
