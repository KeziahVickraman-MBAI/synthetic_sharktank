// Stage 1: the five questions of the guided questionnaire, and the example brief.
import type { BriefAnswers, BriefField } from "../../src/lib/tank/types";

export const BRIEF_QUESTIONS: { id: BriefField; label: string; help: string; placeholder: string }[] = [
  {
    id: "target_user",
    label: "Who is it for?",
    help: "The person who will use it. Be specific: a real kind of person in a real situation.",
    placeholder: "e.g. Parents of toddlers in small city flats",
  },
  {
    id: "problem",
    label: "What problem are they stuck with?",
    help: "What goes wrong today, in their words if you can.",
    placeholder: "e.g. They cannot tell from another room whether the baby is asleep or just quiet",
  },
  {
    id: "context",
    label: "Where and when will they use it?",
    help: "The place, the moment and what else is going on.",
    placeholder: "e.g. In a shared bedroom at night, lights off, phone in another room",
  },
  {
    id: "constraints",
    label: "What limits must the product respect?",
    help: "Size, materials, safety, shipping, anything off-limits. One per line works best.",
    placeholder: "e.g. No camera in the bedroom\nWorks without a subscription\nShips in a small box",
  },
  {
    id: "budget",
    label: "What is the budget?",
    help: "What you can spend on a first batch, and the price a buyer would pay.",
    placeholder: "e.g. First batch under SGD 8,000; retail SGD 49 to 89",
  },
];

/** The example brief: an online store owner looking for a new AI-native home device for adults who look after an elderly parent from afar. */
export const EXAMPLE_ANSWERS: BriefAnswers = {
  target_user: "Adults whose elderly parent lives alone in a flat across town. They work full time, visit at weekends and ring once a day (typical of Singapore HDB households).",
  problem:
    "They cannot tell from afar whether their parent's day is going normally. Cameras feel like spying and get unplugged, wearables are left on the bedside table, and the daily phone call only ever gets the answer that everything is fine.",
  context: "The parent's kitchen and living room. Set up once by the adult child on a weekend visit, then left alone for months: the parent should never have to touch, charge or think about it.",
  constraints: "No camera\nNo wearable\nNo monthly subscription\nThe AI runs on the device and works offline: only a short daily status leaves the flat\nShips in a small box under 500 g\nHousing of one or two moulded or 3D-printed parts",
  budget: "First batch of 300 units for under SGD 12,000. Retail price SGD 59 to 89.",
};
