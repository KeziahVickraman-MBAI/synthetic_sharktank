// Stage 2 (Play): the deck of rule-break cards that demo mode deals from.
//
// Four kinds, after the build prompt: change the goal, ignore a usual constraint, use the
// product in an absurd environment, borrow from an unrelated field. A hand is one of each.
//
// Each template is filled with the brief's own words (src/lib/tank/playDeck.ts). The slots:
//   {user}        who it is for, as a short phrase in lower case: "people in small city flats"
//   {problem}     the first sentence of the problem, as written
//   {place}       where it is used, as a short phrase in lower case
//   {constraint}  one of the brief's constraints, as written
//   {budget}      the first sentence of the budget, as written
//
// Writing rules, so a card reads as a natural sentence for any reasonable brief:
// - {problem}, {constraint} and {budget} always sit inside quotation marks: they are quoted
//   back to the user, so their grammar never has to fit the sentence around them.
// - {place} always sits inside brackets or after a colon, for the same reason.
// - {user} follows a preposition ("for", "with") or comes before "would", "could" or "will",
//   so it never needs a verb that agrees with it.
// - The title is a short instruction that is unique in the deck. The text is one or two sentences.
// - Every card names something from the brief: at least one slot.
import type { RuleBreakKind } from "../../src/lib/tank/types";

export type DealKind = Exclude<RuleBreakKind, "custom">;

export interface RuleBreakTemplate {
  key: string;
  kind: DealKind;
  title: string;
  text: string;
}

export const RULEBREAK_TEMPLATES: RuleBreakTemplate[] = [
  // ---------- Change the goal ----------
  {
    key: "goal-point",
    kind: "goal",
    title: "Make the problem the point",
    text: "Your brief says “{problem}”. For one round, stop treating that as a fault: design a product where it is meant to happen, and is the best part.",
  },
  {
    key: "goal-before",
    kind: "goal",
    title: "Solve the moment before",
    text: "Rewind to just before this goes wrong: “{problem}”. Design for that earlier moment instead, so the trouble never gets its chance.",
  },
  {
    key: "goal-showoff",
    kind: "goal",
    title: "Design for showing off",
    text: "Drop usefulness as the goal. Make something that {user} would show to a friend with pride, even if it did nothing about the problem.",
  },
  {
    key: "goal-bystander",
    kind: "goal",
    title: "Change who benefits",
    text: "Your brief serves {user}. Pick someone else who is nearby when the product is used (a child, a neighbour, a guest, a pet) and make them the one it is really for.",
  },
  {
    key: "goal-ritual",
    kind: "goal",
    title: "Turn it into a ritual",
    text: "Stop trying to save time or effort. Turn the product into a small daily ritual that {user} would miss if it were taken away.",
  },
  {
    key: "goal-teach",
    kind: "goal",
    title: "Make it teach, then leave",
    text: "Change the goal from fixing to teaching. Design it so that after one month it can be given away, because {user} will have learned to manage without it.",
  },
  {
    key: "goal-gift",
    kind: "goal",
    title: "Make it a gift",
    text: "Nobody buys this one for themselves. Design the version that is only ever given as a present to {user}, and decide what the giver is really saying.",
  },
  {
    key: "goal-heirloom",
    kind: "goal",
    title: "Build an heirloom",
    text: "Ignore the first week of use. Design it so that {user} would still be using it, repairing it and showing off its scratches in thirty years.",
  },
  {
    key: "goal-once",
    kind: "goal",
    title: "Design for one use",
    text: "Assume the product is used exactly once and never again. What would make that single use unforgettable for {user}?",
  },
  {
    key: "goal-loud",
    kind: "goal",
    title: "Let it go wrong loudly",
    text: "Do not prevent this: “{problem}”. Design a product that makes it impossible to miss, even a little funny, at the very moment it happens.",
  },
  {
    key: "goal-one-person",
    kind: "goal",
    title: "Design for one person",
    text: "Your brief is for {user}. Narrow it to one real, fussy, particular person you know, and design only for them.",
  },
  {
    key: "goal-opposite",
    kind: "goal",
    title: "Aim for the opposite",
    text: "Whatever success looks like for {user}, flip it. Design the product that proudly delivers the reverse, then ask what it gets right.",
  },

  // ---------- Ignore a usual constraint ----------
  {
    key: "constraint-tear",
    kind: "constraint",
    title: "Tear up one rule",
    text: "Your brief says “{constraint}”. For one round, pretend that rule was never written, design freely, then see what survives when it comes back.",
  },
  {
    key: "constraint-tenfold",
    kind: "constraint",
    title: "Spend ten times more",
    text: "Your budget is “{budget}”. Imagine ten times that, design the lavish version, then keep the one detail you could not bear to lose.",
  },
  {
    key: "constraint-pennies",
    kind: "constraint",
    title: "Make it for pennies",
    text: "Forget “{budget}”. Design the version that costs less than a cup of coffee to make and still earns its place with {user}.",
  },
  {
    key: "constraint-extreme",
    kind: "constraint",
    title: "Obey one rule absurdly",
    text: "Take “{constraint}” and push it far beyond what anyone asked for. What does the product become when that single rule is the only thing that matters?",
  },
  {
    key: "constraint-pieces",
    kind: "constraint",
    title: "Break it into pieces",
    text: "Drop the unspoken rule that this is one object. Design it as a handful of small loose parts that {user} could arrange in any way they like.",
  },
  {
    key: "constraint-unfinished",
    kind: "constraint",
    title: "Ship it unfinished",
    text: "Ignore the rule that a product arrives complete. Sell it half-made, so that {user} must finish it with whatever is already to hand.",
  },
  {
    key: "constraint-wear",
    kind: "constraint",
    title: "Let it wear out",
    text: "Ignore durability. Design it to fade, wear down or dissolve on purpose, and make the moment it gives up useful to {user}.",
  },
  {
    key: "constraint-giant",
    kind: "constraint",
    title: "Make it far too big",
    text: "Ignore size. Design a version much too big for where it belongs ({place}), then work out which part of that giant is worth shrinking back down.",
  },
  {
    key: "constraint-loud",
    kind: "constraint",
    title: "Make it impossible to ignore",
    text: "Products like this are expected to be quiet and keep out of the way. Make yours loud, bright or awkwardly large, so that {user} could not walk past it.",
  },
  {
    key: "constraint-material",
    kind: "constraint",
    title: "Use the wrong material",
    text: "Make it from something nobody would choose for this job: paper, glass, felt, ice or bread. Keep whatever that wrong material does better for {user}.",
  },
  {
    key: "constraint-free",
    kind: "constraint",
    title: "Give it away",
    text: "Ignore the selling price. Assume the product is free for {user}, and work out what else about it would have to earn its keep.",
  },
  {
    key: "constraint-swap",
    kind: "constraint",
    title: "Trade one limit for another",
    text: "Drop “{constraint}” and put a stranger rule in its place: it must fit in a coat pocket, weigh less than an egg, or be made in one piece.",
  },
  {
    key: "constraint-hard",
    kind: "constraint",
    title: "Make it hard on purpose",
    text: "Ignore ease of use. Add one deliberate difficulty that {user} would have to master, and make mastering it the pleasure.",
  },
  {
    key: "constraint-onsite",
    kind: "constraint",
    title: "Make it on the spot",
    text: "Forget factories and shipping. Imagine it can only be made right where it is used ({place}), from what is already there.",
  },

  // ---------- Use it in an absurd environment ----------
  {
    key: "env-orbit",
    kind: "environment",
    title: "Float it in orbit",
    text: "Design it for a space station, where nothing stays put, every drop drifts and there is no up. Then bring the best idea home to the place in your brief ({place}).",
  },
  {
    key: "env-seabed",
    kind: "environment",
    title: "Sink it to the seabed",
    text: "Design it to work ten metres under the sea, for a diver in thick gloves with five minutes of air. Then carry what you learn back to where it belongs: {place}.",
  },
  {
    key: "env-festival",
    kind: "environment",
    title: "Lose it at a festival",
    text: "Move it from the place in your brief ({place}) to the middle of a muddy music festival at night. What must change for it to survive the dark, the noise and a hundred borrowed hands?",
  },
  {
    key: "env-mountain",
    kind: "environment",
    title: "Pitch it on a mountainside",
    text: "Picture {user} using it in a tent on a freezing mountainside, in the dark, wearing mittens. Design for that night, then keep whatever still makes sense in your brief.",
  },
  {
    key: "env-desert",
    kind: "environment",
    title: "Send it with a caravan",
    text: "No water, no shade and no shop for three hundred kilometres. Design it for a camel caravan crossing the desert, then bring the toughest idea back for {user}.",
  },
  {
    key: "env-stage",
    kind: "environment",
    title: "Put it on stage",
    text: "Design it to be used in front of a thousand people, under one spotlight, in complete silence. What would {user} want it to look and sound like then?",
  },
  {
    key: "env-medieval",
    kind: "environment",
    title: "Sell it in a medieval market",
    text: "Go back six hundred years: no plastic, no electricity, no printed words. Design the version a craftsman at a market stall could make for the same trouble: “{problem}”.",
  },
  {
    key: "env-dark",
    kind: "environment",
    title: "Switch off the lights",
    text: "Imagine the place in your brief ({place}) in total darkness, for good. Design the product to be found, understood and used by touch and sound alone.",
  },
  {
    key: "env-nursery",
    kind: "environment",
    title: "Hand it to four-year-olds",
    text: "Leave it in a nursery for an afternoon with twenty four-year-olds. Design the version that survives them, delights them, and still does its job for {user}.",
  },
  {
    key: "env-banquet",
    kind: "environment",
    title: "Serve it at a banquet",
    text: "Take it from the place in your brief ({place}) and set it in the middle of a royal banquet table. What would it have to become to deserve that seat?",
  },
  {
    key: "env-antarctica",
    kind: "environment",
    title: "Leave it in Antarctica",
    text: "Design it for a research hut in Antarctica: minus forty outside, months of darkness, no deliveries until spring. Then bring the hardiest idea back for {user}.",
  },
  {
    key: "env-trapeze",
    kind: "environment",
    title: "Use it on a trapeze",
    text: "Design it for a circus performer halfway up a trapeze: one hand free, everything swinging, an audience watching. Which part of that would also help {user}?",
  },

  // ---------- Borrow from an unrelated field ----------
  {
    key: "borrow-sailor",
    kind: "borrow",
    title: "Steal from a sailor",
    text: "Sailors trust knots that hold under any load and still come undone with one pull. Bring that hold-fast, quick-release thinking to your problem: “{problem}”.",
  },
  {
    key: "borrow-origami",
    kind: "borrow",
    title: "Borrow from origami",
    text: "Origami turns one flat sheet into a rigid shape with folds alone: no glue, no parts. Design the folded version for {user}.",
  },
  {
    key: "borrow-theatre",
    kind: "borrow",
    title: "Steal from the theatre",
    text: "Backstage, every prop has a marked place and every move has a cue. Give your product marks and cues like that, so that using it takes no thought at all for {user}.",
  },
  {
    key: "borrow-firestation",
    kind: "borrow",
    title: "Borrow from a fire station",
    text: "Firefighters lay out their kit so it can be grabbed and put on in seconds, half asleep, in the dark. Design for that kind of speed in the place your brief describes ({place}).",
  },
  {
    key: "borrow-baker",
    kind: "borrow",
    title: "Steal from a baker",
    text: "Bread tells the baker when it is ready: it rises, browns and sounds hollow when tapped. Make your product announce its own state as plainly as that for {user}.",
  },
  {
    key: "borrow-signal",
    kind: "borrow",
    title: "Borrow from railway signals",
    text: "An old railway signal is built to fail safe: if anything breaks, the arm drops to stop under its own weight. Make your product fail in the helpful direction when this happens: “{problem}”.",
  },
  {
    key: "borrow-boardgame",
    kind: "borrow",
    title: "Steal from a board game",
    text: "A good board game teaches its rules through its pieces: tokens, turns and a track to move along. Turn your problem (“{problem}”) into a game, and design the pieces.",
  },
  {
    key: "borrow-climber",
    kind: "borrow",
    title: "Borrow from a climber",
    text: "Climbers never trust a single anchor: anything that matters is held twice. Decide what must never fail for {user}, and give it a second, separate way of working.",
  },
  {
    key: "borrow-magician",
    kind: "borrow",
    title: "Steal from a magician",
    text: "A magician decides exactly where you look and hides the workings in plain sight. Use that misdirection, and a final reveal, on your problem: “{problem}”.",
  },
  {
    key: "borrow-tailor",
    kind: "borrow",
    title: "Borrow from a tailor",
    text: "A tailor never hands over a finished coat: there are fittings, chalk marks and a last adjustment. Design a product that is fitted, marked and adjusted in the place it will live ({place}).",
  },
  {
    key: "borrow-jazz",
    kind: "borrow",
    title: "Steal from a jazz band",
    text: "In a jazz band nobody follows a script: each player listens, then answers. Make a product that answers {user} a little differently every time, like a call and a reply.",
  },
  {
    key: "borrow-post",
    kind: "borrow",
    title: "Borrow from the post office",
    text: "The post moves millions of objects with only an address and a slot of the right size. What is the address, and what is the slot, in your problem: “{problem}”?",
  },
  {
    key: "borrow-pitcrew",
    kind: "borrow",
    title: "Steal from a pit crew",
    text: "A racing pit crew changes four wheels in two seconds because every tool has one job and every hand has one place. Design the two-second version for {user}.",
  },
];
