// The questionnaire (max 6 questions) and the demo case.
// The demo seller sells AI-powered consumer gadgets. Transcribers and pet
// companions are EXAMPLES of their space, not products we have selected.

export const QUESTIONS = [
  { id: "q1", label: "What do you sell now, and to whom?", placeholder: "Products, customers, where you sell" },
  { id: "q2", label: "Price range of your best-selling items?", placeholder: "e.g. SGD 40–90" },
  { id: "q3", label: "What do customers complain about or ask for that you can't offer?", placeholder: "Reviews, messages, returns" },
  { id: "q4", label: "Sourcing setup?", placeholder: "Own supplier / OEM / dropship / none", options: ["Own supplier", "OEM", "Dropship", "None yet"] },
  { id: "q5", label: "What would make a new product a win for you?", placeholder: "Margin, repeat buyers, brand-building, new customer segment" },
  { id: "q6", label: "Anything off-limits?", placeholder: "Budget ceiling, regulated categories, bulky shipping" },
] as const;

export type QuestionId = (typeof QUESTIONS)[number]["id"];
export type Answers = Record<QuestionId, string>;

export const EMPTY_ANSWERS: Answers = { q1: "", q2: "", q3: "", q4: "", q5: "", q6: "" };

export const DEMO_CASE: Answers = {
  q1: "AI-powered consumer gadgets, such as voice transcribers and pet companion devices, for busy young professionals and pet owners in Singapore. We sell on Shopee, Lazada and our own Shopify store.",
  q2: "SGD 60–150. Our best sellers are around SGD 89.",
  q3: "Something that stays useful after the novelty wears off. Customers say our gadgets feel like toys after a month, they ask for things that work offline and keep their data private, and pet owners want help while they travel.",
  q4: "OEM: two Shenzhen manufacturers who can customise existing hardware. No factory of our own.",
  q5: "If customers keep coming back for refills or accessories, at a 40%+ gross margin. That also builds our brand beyond being one more gadget shop.",
  q6: "First batch budget about SGD 30k. No medical claims or products that need special approval. Nothing bulky or fragile to ship.",
};
