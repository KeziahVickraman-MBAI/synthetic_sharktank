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

/** The example brief: an online store owner looking for a new AI-native home device, in the vein of the Plaud NotePin, for busy parents. */
export const EXAMPLE_ANSWERS: BriefAnswers = {
  target_user: "Busy working parents in city flats who already buy AI gadgets online: the shopper who owns a Plaud NotePin, an AI photo frame or a smart speaker. Aged 30 to 45, typical of Singapore households.",
  problem:
    "Important family information is said out loud and then lost. What the doctor said, what the teacher mentioned at pick-up, who promised to buy what: nobody types it into an app, and smart speakers answer questions but remember nothing about the household.",
  context: "The kitchen, the dining table and the front door of a family flat. Every adult in the home uses it and the children see it every day. Out of the box and working in five minutes.",
  constraints: "The AI is the product: it listens and explains and does far more than send an alert\nIt is always clear when it is listening: a light or a physical switch\nSpeech is turned into text on the device and never leaves the home as audio\nNo monthly subscription for the core features\nShips in a small box under 500 g\nHousing of one or two moulded or 3D-printed parts",
  budget: "First batch of 300 units for under SGD 25,000. Retail price SGD 99 to 149.",
};
