// Stage 3b, the "mutate" button: random wild twists. The SERVER picks one (preferring twists not
// yet used in the session) and the model must take it literally. Short and playful on purpose.
// Pure data: safe on the server, in the browser and in tests.

export interface Twist {
  id: string;
  /** The twist as the user and the model see it. Stored as the new idea's `instruction`. */
  text: string;
  /** Scripted (demo) output only: a name word, what the twist does to any product ("it ..."), and a size factor. */
  demo: { word: string; effect: string; scale?: number };
}

const t = (id: string, text: string, word: string, effect: string, scale?: number): Twist => ({ id, text, demo: { word, effect, ...(scale ? { scale } : {}) } });

export const TWISTS: Twist[] = [
  t("sound", "It must also make a sound.", "Chiming", "gains a small striker that taps its own wall whenever its state changes, so it can be heard from the next room"),
  t("scale", "Make it ten times bigger or ten times smaller.", "Thimble", "shrinks to a tenth of its size, so it becomes something to carry, give away or line up by the dozen", 0.1),
  t("blindfold", "A child must be able to assemble it blindfolded.", "Snap-Fit", "is cut down to three chunky parts that only fit together one way, so it can be built by feel alone"),
  t("upside-down", "It must work upside down.", "Inverted", "is turned over, so what was the base becomes a hanging point and it works from above instead of below"),
  t("no-hands", "It must be usable without hands.", "Elbow", "is worked with an elbow, a foot or a nudge of the hip instead of the hands"),
  t("dark", "It must be readable in complete darkness.", "Night", "gains raised marks and one glow-in-the-dark part, so its state can be read by touch or in the dark"),
  t("gift", "It must be something you would give as a wedding present.", "Heirloom", "is redrawn as a keepsake, with a heavier, finer body and a place for a name and a date"),
  t("letterbox", "It must post through a letterbox.", "Letterbox", "is split into flat pieces no thicker than 25 mm that slot together without tools"),
  t("one-material", "Make it from a single material, with no fixings.", "Monolith", "is redrawn as one piece of one material, with its hinges and clips formed in the part itself"),
  t("two-people", "Two people must have to use it together.", "Duet", "is changed so that it only works when two people handle it at once, one on each side"),
  t("time", "It must also tell the time.", "Hour", "gains a part that marks the passing of the day, so it doubles as a slow clock"),
  t("packaging", "The packaging must become part of the product.", "Boxed", "ships inside a box that becomes its base, so nothing is thrown away"),
  t("one-moving-part", "It must have exactly one moving part, and that part must be the star.", "Solo", "is stripped back to a single, oversized moving part that does all the work in plain sight"),
  t("float", "It must float.", "Floating", "is given a sealed air chamber, so it floats upright in a bowl, a sink or a bath"),
  t("worn", "It must be worn on the body.", "Worn", "is reshaped to hang from a belt, a strap or a wrist, so it goes wherever its owner goes", 0.6),
  t("stack", "It must stack ten high.", "Stacking", "gains a stepped rim and a matching foot, so ten of them stand in a steady tower"),
  t("dog", "A dog must be able to operate it.", "Paw", "is fitted with a wide, low paddle that a paw or a nose can press"),
  t("storm", "It must work in a storm.", "Storm", "is weighted, sealed and tied down, so wind and rain make no difference to it"),
  t("game", "It must be a game for two players.", "Game", "is given two sides, a score track and a reason to take turns, so using it becomes a small game"),
  t("toy", "It must be mistaken for a toy.", "Toy", "is redrawn with rounded, chunky forms and one part that is simply fun to flick"),
  t("century", "It must last a hundred years.", "Century", "is made thicker and simpler, and every part that wears can be replaced by hand"),
  t("compost", "It must be used once and then buried in the garden.", "Compost", "is made to be used and then buried, breaking down in the soil within a season"),
  t("soapy", "It must work with wet, soapy hands.", "Grip", "gains deep ribs and a wide flared lip, so wet or soapy hands cannot slip on it"),
  t("pocket", "It must fit in a coat pocket.", "Pocket", "folds or telescopes down until it slips into a coat pocket", 0.5),
  t("ceiling", "It must hang from the ceiling.", "Hanging", "leaves the surface it stood on and hangs from a single hook overhead"),
  t("secret", "It must have a secret compartment.", "Secret", "hides a second, smaller space inside itself that only its owner knows how to open"),
  t("identical", "It must be built from identical pieces.", "Modular", "is rebuilt from one repeated piece, so any number of them makes a bigger or smaller version"),
  t("daily-shape", "It must change shape during the day.", "Daylight", "is opened in the morning and closed at night by hand, and its shape shows which it is"),
  t("street", "It must be readable from across the street.", "Signal", "gains one large, high-contrast flag whose position can be read from across the street", 1.2),
  t("missing-part", "Remove its most important part.", "Hollow", "loses the part everyone assumes it needs, and the rest is reshaped to do that job"),
  t("touch", "It must work for someone who cannot see.", "Tactile", "tells everything it has to tell through shape, texture and click, with nothing to read"),
  t("shared", "It must be shared by a whole street.", "Shared", "grows a place for several owners at once, each with a marker of their own", 1.5),
  t("drop", "It must survive a fall from a first-floor window.", "Tumble", "is given a springy outer cage and no sharp corners, so it bounces rather than breaks"),
  t("half-price", "It must cost half as much to make.", "Lean", "is cut to the fewest, thinnest parts that still work, and anything decorative goes", 0.9),
];

export const twistByText = (text: string | null | undefined) => TWISTS.find((x) => x.text === text) ?? null;
