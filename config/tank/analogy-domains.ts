// Stage 3, PLATFORM set: the distant domains a forced analogy is drawn from (after Boden's
// transformational creativity). The SERVER picks three at random for each model lane; the model
// never chooses its own domain. All of them are deliberately far from consumer products.
// Pure data: safe on the server, in the browser and in tests.

export interface AnalogyDomain {
  id: string;
  /** Shown to the user and stored in `run.analogy_domains`. */
  name: string;
  /** One working principle from the domain. Completes "In <name>, ...". Offered to the model as a starting point only. */
  principle: string;
  /** Scripted (demo) output only: a name word, and the principle turned into a part of a product ("a ... that ..."). */
  demo: { word: string; feature: string };
}

const d = (id: string, name: string, principle: string, word: string, feature: string): AnalogyDomain => ({ id, name, principle, demo: { word, feature } });

export const ANALOGY_DOMAINS: AnalogyDomain[] = [
  d("railway-signalling", "Railway signalling", "the position of a signal arm tells a driver the state of the line at a glance, with no words and no power", "Semaphore", "a counterweighted signal arm that swings up when it needs attention"),
  d("tide-pools", "Tide pools", "creatures survive by clinging to bare rock that nothing else uses, and by sealing a little water inside themselves until the tide returns", "Limpet", "a domed shell that clamps onto any smooth upright surface and seals in what it holds"),
  d("beekeeping", "Beekeeping", "six-sided cells share their walls, so a hive stores the most with the least material, and frames lift out one at a time", "Honeycomb", "six-sided cells that lock together and lift out one at a time"),
  d("bell-ringing", "Bell-ringing", "a heavy bell is swung full circle and balanced mouth-up, so a light pull at the right moment controls a great weight", "Belfry", "a weighted body that rests balanced upright and tips over with one light pull"),
  d("lighthouse-keeping", "Lighthouse keeping", "a small flame is made visible for miles by a ring of stepped lenses, and a falling weight keeps it turning unattended through the night", "Beacon", "a stepped ring that gathers the light in the room and throws it one way, so its state can be seen from far off"),
  d("origami", "Origami", "a flat sheet becomes a rigid, three-dimensional form through folds alone, and packs flat again", "Origami", "a pleated body that folds up from a flat sheet and packs flat again"),
  d("mycelium-networks", "Mycelium networks", "fine threads link many plants underground and move water and food from those that have plenty to those in need", "Mycelium", "thin linking channels that carry a surplus from one unit to the next one that needs it"),
  d("sundials", "Sundials", "a fixed fin and a marked surface turn the moving shadow of the sun into a reading, with no moving parts", "Sundial", "a fixed fin whose shadow sweeps engraved marks to give a reading with no moving parts"),
  d("rain-chains", "Rain chains", "roof water is led down a chain of small cups in plain sight, each one overflowing into the next, instead of being hidden in a pipe", "Rain-Chain", "a hanging chain of small cups, each overflowing into the one below"),
  d("steelyard-balances", "Steelyard balances", "one small weight slid along a notched beam weighs anything, because position on the beam stands in for mass", "Steelyard", "a notched beam with one sliding weight, so position on the beam shows the amount"),
  d("self-righting-buoys", "Self-righting buoys", "a low, heavy keel brings a tipped buoy back upright, and how it sits in the water shows how it is loaded", "Keel", "a weighted round keel that rights itself when knocked and leans to show how full it is"),
  d("abacus", "The abacus", "the position of a bead on a rail stores a number without ink, power or memory", "Abacus", "beads on a rail whose positions keep count without ink, power or memory"),
  d("sail-trim", "Sail trim", "a sail is not pushed against the wind but set at an angle to it, and small adjustments change everything", "Sail", "a small swivelling sail that is trimmed by hand to catch or block what comes at it"),
  d("canal-locks", "Canal locks", "boats climb a hill in steps, because a chamber with a gate at each end lets the water do the lifting", "Lock-Gate", "two small gates with a chamber between them, so things move through one measured step at a time"),
  d("weathervanes", "Weathervanes", "a balanced arrow on a free pivot turns itself to show which way the wind is blowing", "Weathervane", "a balanced arm on a free pivot that turns itself to point at whatever has changed"),
  d("clock-escapements", "Clock escapements", "a toothed wheel is let go one tooth at a time by a rocking catch, so stored energy is spent in small, equal steps", "Escapement", "a toothed wheel and a rocking catch that let it advance exactly one click at a time"),
  d("sailors-knots", "Sailors' knots", "a hitch grips harder the more it is pulled, yet shakes loose in a second when the load comes off", "Cleat", "a horned cleat that grips tighter the harder it is pulled and lets go with one flick"),
  d("beaver-dams", "Beaver dams", "a loose weave of sticks slows water without stopping it, and the pond behind it sets its own level through a spillway", "Spillway", "a notched spillway that sets its own level and lets any surplus run off harmlessly"),
  d("termite-mounds", "Termite mounds", "tall chimneys and buried tunnels keep the nest cool, because warm air rising pulls fresh air in below", "Chimney", "a central chimney that pulls air up through the body, so it cools and dries itself"),
  d("pine-cones", "Pine cones", "scales open in dry air and close in damp air by themselves, because two layers of the same material swell differently", "Pinecone", "overlapping scales that open when dry and close when damp, with only the material doing the work"),
  d("spider-webs", "Spider webs", "a few strong spokes carry the load, a fine spiral does the catching, and one signal thread tells the spider where to look", "Web", "a few strong spokes with a light spiral between them, and one signal line that moves when anything lands"),
  d("nautilus-shells", "Nautilus shells", "the animal grows by adding a slightly larger chamber and sealing off the last one", "Nautilus", "a spiral of chambers, each a little larger than the last, added one at a time as needs grow"),
  d("sand-timers", "Sand timers", "a fixed amount of sand through a narrow neck measures time, and turning it over starts it again", "Sandglass", "two chambers joined by a narrow neck, so a slow, visible trickle measures out time"),
  d("fishing-floats", "Fishing floats", "a slim float sits upright and steady until something tugs the line, then dips or lies flat, so a tiny pull becomes a clear signal", "Bobber", "a slim float that stands upright when all is well and tips flat the moment something changes"),
  d("longbows", "Longbows", "a bent limb stores the slow pull of an arm and gives it back in an instant", "Longbow", "a springy bowed strip that stores a slow push and releases it in one clean snap"),
  d("dry-stone-walls", "Dry-stone walls", "stones with no mortar hold each other up by weight and friction, so the wall can flex, drain and be rebuilt by hand", "Drystone", "loose blocks shaped to lock by weight alone, so it can be rebuilt in any arrangement without fixings"),
  d("block-and-tackle", "Block and tackle", "a rope run through several pulleys trades distance for force, so one hand can lift a heavy load", "Tackle", "a small pulley and line that let one finger raise and lower the whole load"),
  d("letterpress", "Letterpress printing", "single letters are locked into a frame, printed, then released and reused in a new order", "Letterpress", "movable tiles locked in a frame that can be released and rearranged in seconds"),
  d("aqueducts", "Aqueducts", "water crosses whole valleys on a slope of a few centimetres per kilometre: a steady, gentle fall does the work of a pump", "Aqueduct", "a long, barely sloping channel that moves things along by gravity alone"),
  d("music-boxes", "Music boxes", "pins on a turning drum pluck tuned teeth, so a pattern of bumps becomes a tune", "Pin-Drum", "a turning drum with movable pins that sets things off in a fixed order"),
  d("hand-looms", "Hand looms", "threads lifted in turn let a shuttle pass, so two simple motions repeated build a strong sheet", "Loom", "an over-and-under weave of flat strips that makes a strong, open, flexible wall"),
  d("climbing-cams", "Climbing cams", "a curved cam wedges tighter in a crack the harder it is pulled, and releases with a trigger", "Cam", "a pair of curved cams that wedge tighter in a gap the harder they are pulled"),
  d("burrs", "Burrs", "tiny hooks catch on any loop of fur and hold until they are peeled away", "Burr", "a field of tiny hooks that grips fabric or mesh anywhere and peels off cleanly"),
  d("weaver-bird-nests", "Weaver bird nests", "a hanging nest woven from grass keeps eggs dry and out of reach, and is entered from below", "Weaver", "a hanging pouch entered from below, so its contents stay dry and out of reach"),
  d("hermit-crabs", "Hermit crabs", "an animal borrows a shell and trades up to a bigger one as it grows, passing the old one on", "Hermit", "a shell that is swapped for the next size up as needs grow, with the old one passed on"),
  d("flying-buttresses", "Flying buttresses", "a thin wall stands tall because an outside arch carries the sideways push down to the ground", "Buttress", "slim outside ribs that carry the load to the ground, so the wall itself can be thin"),
  d("suspension-bridges", "Suspension bridges", "a deck hangs from cables in pure tension, so very little material spans a great distance", "Suspension", "a deck hung from two thin cables in tension, so it spans a gap with almost no material"),
  d("keystone-arches", "Keystone arches", "wedge-shaped stones lock each other in place, and the last one in, the keystone, makes the whole arch stand", "Keystone", "wedge-shaped segments that lock into an arch when the last piece is pressed home"),
  d("contour-maps", "Contour maps", "lines joining points of equal height turn a hill into a flat picture you can read at a glance", "Contour", "stepped terraces that make levels and amounts readable at a glance"),
  d("brewing-airlocks", "Brewing airlocks", "a bend of water lets gas bubble out but lets nothing back in", "Airlock", "a water-trap bend that lets air out and lets nothing back in"),
  d("river-deltas", "River deltas", "a river slows, splits into many small channels and drops what it carries evenly across a fan", "Delta", "a fan of dividing channels that shares out whatever is poured in"),
  d("theatre-counterweights", "Theatre counterweights", "heavy scenery is balanced by counterweights, so one stagehand can fly it in and out silently", "Counterweight", "a counterweight on a line that balances the load, so it glides up and down at a touch"),
  d("coral-reefs", "Coral reefs", "tiny animals build on the skeletons of earlier ones, so the structure grows wherever conditions are best", "Coral", "a branching frame that is extended one small piece at a time, wherever it does best"),
  d("venus-flytraps", "Venus flytraps", "two lobes snap shut only when a trigger hair is touched twice, so nothing is wasted on a false alarm", "Flytrap", "a two-lobed lid that snaps shut only on the second touch, never by accident"),
  d("railway-turntables", "Railway turntables", "a short length of track on a pivot turns a whole locomotive to face any one of many stalls", "Turntable", "a turntable that swings one opening round to face any of several bays"),
  d("astrolabes", "Astrolabes", "nested rings turned by hand show where the sun and stars will be on any date", "Astrolabe", "nested rings turned by hand to line up marks, working as a calendar with nothing to read"),
  d("weather-glasses", "Weather glasses", "water in a sealed spout rises and falls with the pressure of the air, so the weather is read from a level", "Weatherglass", "a narrow sight spout where a rising or falling level shows the state at a glance"),
  d("igloos", "Igloos", "blocks of snow spiral upward into a dome that holds itself up, and a sunken entrance traps the warm air inside", "Igloo", "a dome built from a rising spiral of blocks, with a low entrance that keeps warmth in"),
  d("mangrove-roots", "Mangrove roots", "arching stilt roots hold a tree above shifting mud and slow the water around it", "Mangrove", "arching stilt legs that hold it clear of a wet or cluttered surface"),
  d("funicular-railways", "Funicular railways", "two cars on one cable balance each other, so the car going down hauls the other one up", "Funicular", "two carriers on one line that balance each other, so lowering one raises the other"),
  d("thatching", "Thatching", "bundles of reed laid steeply shed rain off their tips, so no drop travels more than a few centimetres into the roof", "Thatch", "overlapping layers laid steeply, so water runs off the tips and never soaks in"),
  d("timber-joinery", "Timber joinery", "interlocking joints hold a frame together without nails, and a single wedge locks the lot", "Joinery", "interlocking joints locked by one sliding wedge, with no screws or glue"),
  d("tightrope-walking", "Tightrope walking", "a long, heavy pole held low slows every wobble and gives the walker time to correct it", "Tightrope", "a long, low balancing bar that slows any wobble and settles it level"),
  d("diving-bells", "Diving bells", "air trapped under an open-bottomed bell stays put as it is lowered, keeping what is inside dry under water", "Diving-Bell", "an open-bottomed bell that traps a pocket of air and keeps what is under it dry"),
];

export const domainByName = (name: string) => ANALOGY_DOMAINS.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()) ?? null;
