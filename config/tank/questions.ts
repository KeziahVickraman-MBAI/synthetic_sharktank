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

/** The example brief: a home-goods seller looking for a new product for herb growers in small flats. */
export const EXAMPLE_ANSWERS: BriefAnswers = {
  target_user: "People in small city flats (Singapore HDB flats and condos) who cook at home and try to keep fresh herbs alive on the kitchen windowsill.",
  problem:
    "Supermarket herb pots die within two weeks. Owners forget to water or they overwater, the sill gets harsh afternoon sun, and the pots topple or drip onto the sill.",
  context: "A narrow kitchen windowsill about 12 cm deep, hot and humid, next to the sink. Used in passing while cooking, a few seconds at a time, often with wet hands.",
  constraints: "No electronics or batteries\nFood-safe materials\nFits a 12 cm deep sill\nShips nested or flat in a small box under 1 kg\nOne or two moulded or 3D-printed parts",
  budget: "First batch of 300 units for under SGD 4,000. Retail price SGD 25 to 39.",
};
