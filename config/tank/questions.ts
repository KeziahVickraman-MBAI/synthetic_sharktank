// Stage 1: the five questions of the guided questionnaire, and the example brief.
import type { BriefAnswers, BriefField, ProfileAnswers, ProfileField } from "../../src/lib/tank/types";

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

// ---------- The product profile (optional): the AI Electronics Product Questionnaire ----------
// Three sections, walked one at a time. Every answer is optional; filled ones join the brief text every model sees.

export const PROFILE_QUESTIONS: { id: ProfileField; n: number; label: string; help: string; placeholder: string }[] = [
  { id: "trend_gap", n: 1, label: "Which AI electronics trend is gaining traction with Singapore buyers, and where is the gap no one has filled well?", help: "If unsure: which AI gadgets trend on Shopee, Lazada or TikTok Shop? What do the 1 to 3 star reviews of the top sellers say they get wrong?", placeholder: "e.g. AI voice recorders sell well, but reviews complain that summaries are in English only" },
  { id: "why_physical", n: 2, label: "Why does this need to be a physical AI device rather than an app on the phone people already own?", help: "If unsure: what can it do that a phone can't (always-on, hands-free, no screen, always within reach)? Would you still buy it if a free app did 80% of it?", placeholder: "e.g. It sits on the kitchen wall, always listening for family notes, so nobody has to open an app" },
  { id: "user_task", n: 3, label: "Who is the target user, and which everyday task will the AI make faster, easier or more enjoyable?", help: "If unsure: describe one moment in their day when they would reach for it, and how often.", placeholder: "e.g. A parent at pick-up time, several times a day, capturing what the teacher said" },
  { id: "ai_split", n: 4, label: "Which AI work happens on the device and which in the cloud, and what does that mean for speed, privacy and offline use?", help: "If unsure: must it work without Wi-Fi? Is a 1 to 2 second delay acceptable?", placeholder: "e.g. Speech to text on the device; summaries in the cloud; a 2 second delay is fine" },
  { id: "build_route", n: 5, label: "Will you design your own hardware, customise an existing AI-ready platform, or private-label a supplier's finished product?", help: "If unsure: can you find 3 manufacturers on Alibaba, 1688 or at trade fairs making something close? Can you hire someone for firmware and app changes?", placeholder: "e.g. Customise an existing AI-ready module from a Shenzhen supplier" },
  { id: "ai_cost", n: 6, label: "Which AI models or services will power it, and what will they cost you per active user per month?", help: "If unsure: a well-known AI API, an open-source model or the supplier's built-in service? Interactions per day times cost per interaction.", placeholder: "e.g. An open-source model on the device; about 20 cloud calls a day at under SGD 0.50 a month" },
  { id: "after_sale", n: 7, label: "How will the product keep working and improving after the sale?", help: "If unsure: who runs the app and servers if the supplier stops? Does it still do its basic job if the cloud is offline? Can you send updates over Wi-Fi?", placeholder: "e.g. Core features work offline; updates over Wi-Fi; we run the app ourselves" },
  { id: "price_model", n: 8, label: "What price and business model cover the hardware, ongoing AI costs and marketplace fees, with a healthy margin?", help: "If unsure: what do the top 5 similar gadgets charge? Add landed cost, marketplace fees (often 15 to 25% or more) and a year of AI running costs. Could accessories or a subscription add repeat income?", placeholder: "e.g. SGD 129, one-off; no subscription; optional accessory pack" },
  { id: "data_rules", n: 9, label: "What data does it collect, and how will you meet Singapore's privacy, safety and registration rules?", help: "If unsure: does it record voice, video, photos or location, where is it stored and for how long? IMDA registration for Wi-Fi or Bluetooth, battery UN38.3 reports, children's rules, CSA Cybersecurity Labelling Scheme.", placeholder: "e.g. Voice only, processed on the device, deleted after 30 days; supplier module already IMDA registered" },
  { id: "proof_test", n: 10, label: "How will you prove the AI works, both in your listing and in a small test before scaling?", help: "If unsure: can you show it in a 15 second video and back each claim (accuracy, languages, battery hours)? Could you test 20 to 50 units first? What rating or return rate makes you stop or reorder?", placeholder: "e.g. Pilot of 30 units; stop if the rating is under 4.0 or returns pass 10%" },
];

export const PROFILE_SECTIONS: { id: string; title: string; blurb: string; fields: ProfileField[] }[] = [
  { id: "market", title: "Market and user", blurb: "Why this product, and for whom.", fields: ["trend_gap", "why_physical", "user_task"] },
  { id: "build", title: "Build and AI", blurb: "How it works and how you will make it.", fields: ["ai_split", "build_route", "ai_cost", "after_sale"] },
  { id: "business", title: "Business and trust", blurb: "Price, rules and proof.", fields: ["price_model", "data_rules", "proof_test"] },
];

/** A profile that fits the example brief (the AI family-memory device). */
export const EXAMPLE_PROFILE: ProfileAnswers = {
  trend_gap: "AI voice recorders such as the Plaud NotePin sell well on Shopee and TikTok Shop. Reviews say they suit meetings, not family life, and summaries only come out in English.",
  why_physical: "It stays on the kitchen wall, always within reach and hands-free. Busy parents will not open a phone app with a baby in one arm.",
  user_task: "A parent at pick-up time or after a doctor's visit says what was agreed out loud. It is used several times a day, by every adult in the home.",
  ai_split: "Speech to text runs on the device, so audio never leaves the home. Summaries use a cloud model. It must still record offline, and a 2 second delay is fine.",
  build_route: "Customise an existing AI-ready module from a Shenzhen supplier. I can find three makers on Alibaba and hire a freelancer for firmware and app changes.",
  ai_cost: "Open-source speech model on the device. About 20 cloud summaries a day per home, under SGD 0.50 a month.",
  after_sale: "Core recording and notes keep working with the cloud off. Updates over Wi-Fi. We run the app and servers ourselves.",
  price_model: "Retail SGD 129 once, with no subscription. Marketplace fees of about 20% and a year of AI cost still leave a margin of about 30%. An optional accessory pack adds repeat income.",
  data_rules: "Records voice only, never video. Speech is processed on the device and notes are deleted after 30 days unless saved. The supplier module is IMDA registered and the battery has UN38.3 reports.",
  proof_test: "A 15 second video of a doctor's note turned into a family to-do. Test 30 units first. Stop if the rating is under 4.0 or returns pass 10%; reorder at 4.3 and above.",
};
