// DEMO MODE: scripted answers used when there is no ANTHROPIC_API_KEY (or MOCK_AI=true).
// Lets the team click through the whole flow without spending API credits.
// Demo sessions and log entries are flagged mock=true so they never mix with real data.
import type { BaselineModel, IdeaFields, IntakeQuestion } from "./schemas";

const Q = (
  topic: string,
  question: string,
  input_type: IntakeQuestion["input_type"],
  options: string[],
  why_asking: string,
): IntakeQuestion => ({ done: false, topic, question, input_type, options, why_asking, is_probe: false, probe_reason: "" });

const QUESTIONS: Record<"A" | "B", IntakeQuestion[]> = {
  A: [
    Q("what they sell", "What kinds of hardware products do you sell?", "multi_choice",
      ["Power tools", "Hand tools", "Fasteners & fittings", "Electrical & lighting", "Plumbing", "Smart home devices"],
      "Product mix shapes which customers and models make sense."),
    Q("sales channels", "Where do most of your orders come from today?", "multi_choice",
      ["Shopee", "Lazada", "Own website", "B2B accounts", "Physical shop"],
      "Channel dependence is often the biggest lever, and the biggest risk."),
    Q("customer types", "Who buys from you most often?", "choice",
      ["DIY homeowners", "Contractors & handymen", "Small businesses", "Facilities / property managers", "A mix"],
      "Different buyers pay for very different things."),
    Q("price points and margins", "Roughly what gross margin do you make on a typical order?", "choice",
      ["Under 15%", "15–25%", "25–40%", "Over 40%", "Not sure"],
      "Thin margins push us toward services and bundles."),
    Q("biggest current pain", "What is the most frustrating part of the business right now?", "text", [],
      "Pains often hide the best opportunities."),
    Q("existing assets", "Which of these do you already have?", "multi_choice",
      ["Thousands of product reviews", "A repeat-customer list", "Warehouse space", "Exclusive supplier deals", "Installers I trust"],
      "Ideas that reuse existing assets are cheaper to test."),
  ],
  B: [
    Q("skills and experience", "In general terms, what kind of security work do you do?", "choice",
      ["Security operations / monitoring", "Penetration testing", "Governance, risk & compliance", "Security engineering", "Incident response"],
      "Your core skill is the raw material for the business."),
    Q("problems seen up close", "What security problem do you see organisations struggle with again and again?", "text", [],
      "Recurring pain you have seen first-hand is a strong starting point."),
    Q("who they could sell to", "Who would you most like to sell to?", "choice",
      ["SMEs", "Startups", "Schools & non-profits", "Large enterprises", "Individuals / families"],
      "The buyer decides price, sales cycle and channel."),
    Q("time commitment", "How much time can you put in over the next 6 months?", "choice",
      ["A few hours a week", "Evenings & weekends", "Half-time", "Full-time"],
      "Some models need full-time attention from day one."),
    Q("savings runway", "If you went full-time, how long could you live on savings?", "choice",
      ["Under 3 months", "3–6 months", "6–12 months", "Over 12 months"],
      "Runway decides how long you can wait for revenue."),
    Q("comfort with sales", "How comfortable are you with selling and pitching?", "choice",
      ["I avoid it", "I can do it if I must", "I'm fairly comfortable", "I enjoy it"],
      "We'll favour models that fit how you like to find customers."),
  ],
};

const INSIGHTS = {
  A: {
    observations: [
      "About 70% of orders come through Shopee and Lazada.",
      "Margins are 15–25% and squeezed by marketplace fees and price-matching.",
      "Contractors reorder the same items often.",
      "There are thousands of product reviews and a repeat-customer list.",
      "The owner wants to depend less on marketplaces.",
    ],
    insights: [
      { text: "The real asset may be knowing what contractors need next, not the tools themselves.", based_on: [3, 4] },
      { text: "Price-matching suggests customers see the shop as interchangeable; trust, not price, could be the lever.", based_on: [1, 2] },
      { text: "Leaving marketplaces may be less about channels and more about owning the customer relationship.", based_on: [1, 5] },
      { text: "The reviews could be valuable to people who are not buying tools at all.", based_on: [4] },
    ],
  },
  B: {
    observations: [
      "Works in security operations and monitoring.",
      "Sees small organisations with no one watching their alerts.",
      "Wants to sell to SMEs.",
      "Can commit evenings and weekends for 6 months.",
      "Does not enjoy cold outreach.",
    ],
    insights: [
      { text: "SMEs may not lack tools; they lack someone who notices.", based_on: [1, 2] },
      { text: "Selling through people SMEs already trust could avoid cold outreach entirely.", based_on: [3, 5] },
      { text: "A side-project start favours something that runs without the founder on call.", based_on: [4] },
    ],
  },
};

const HMW = {
  A: [
    { text: "How might we help busy contractors get the parts they need so that no job-day is lost to a missing item?", rationale: "Contractors reorder often (obs. 3) and the shop knows what they need next (insight 1)." },
    { text: "How might we help DIY buyers trust a seller's advice so that they choose a shop, not just a price?", rationale: "Price-matching and interchangeability (insight 2)." },
    { text: "How might we help the business own its customer relationships so that marketplaces stop setting the terms?", rationale: "Marketplace dependence and the owner's goal (obs. 1, 5)." },
  ],
  B: [
    { text: "How might we help SME owners know someone is watching their security so that they can focus on running the business?", rationale: "No one watches the alerts (obs. 2; insight 1)." },
    { text: "How might we help the IT providers SMEs already trust handle security so that SMEs get protected without a new vendor?", rationale: "Avoid cold outreach by selling through trusted people (insight 2)." },
  ],
};

const SUMMARY = {
  A: `**Business today**
- Online seller of power tools, hand tools and fittings; mostly own-brand resale
- ~70% of orders from Shopee and Lazada, remainder from a small own website

**Customers & channels**
- Mix of DIY homeowners and contractors; contractors reorder often

**Assets & constraints**
- Thousands of product reviews, a repeat-customer list, small warehouse in Kallang
- Margins 15–25% and squeezed by marketplace fees and price-matching

**Goals & risk appetite**
- Wants to depend less on marketplaces; moderate risk appetite
- Unknown: available budget`,
  B: `**Background (general terms)**
- Works in security operations / monitoring
- Repeatedly sees small organisations with no one watching their alerts

**Target & time**
- Wants to sell to SMEs; can commit evenings & weekends for 6 months
- 6–12 months runway if full-time later

**Working style**
- Can sell if needed but does not enjoy cold outreach
- Solo for now; Unknown: risk appetite`,
};

const BASELINE: Record<"A" | "B", BaselineModel> = {
  A: {
    title: "Marketplace hardware reseller",
    customer: "DIY homeowners and small contractors in Singapore buying tools online.",
    value_proposition: "Wide range of tools at competitive prices with fast local delivery.",
    channel: "Shopee and Lazada storefronts, plus a small own website.",
    revenue_model: "One-off product sales at 15–25% gross margin.",
    key_resources: "Inventory, Kallang warehouse, product reviews, repeat-customer list.",
    partners: "Overseas and local suppliers, marketplaces, courier partners.",
    cost_structure: "Inventory, marketplace fees, ads, warehouse rent, delivery (assumed).",
  },
  B: {
    title: "Freelance security consultant",
    customer: "Singapore SMEs needing occasional security help.",
    value_proposition: "Expert security advice and assessments on demand.",
    channel: "Referrals, LinkedIn and word of mouth.",
    revenue_model: "Hourly or per-project consulting fees.",
    key_resources: "Personal security operations expertise and professional network.",
    partners: "IT service providers who refer clients (assumed).",
    cost_structure: "Mostly the founder's time; tools and insurance (assumed).",
  },
};

const I = (
  distance: IdeaFields["distance"],
  name: string,
  pitch: string,
  target_customer: string,
  value_proposition: string,
  revenue_model: string,
  why_now: string,
  operators: IdeaFields["operators"],
  blocks_mutated: IdeaFields["blocks_mutated"],
  mutation_note: string,
  core_twist: string,
  riskiest_assumption: string,
): IdeaFields => ({
  name, pitch, target_customer, value_proposition, revenue_model, why_now, operators,
  blocks_mutated, mutation_note, distance, core_twist, riskiest_assumption,
});

const IDEAS: Record<"A" | "B", IdeaFields[]> = {
  A: [
    I("NEAR", "Contractor Restock Club", "Your regular fittings, auto-delivered before you run out.",
      "Small contractors and handymen", "Never lose a job-day to a missing part.", "Monthly restock subscription with member pricing",
      "Contractors already reorder the same items; the data is in the order history.", ["SEGMENT", "SERVITISE"],
      ["customer", "revenue_model"], "Revenue model: one-off sales -> restock subscription", "Predictive restock from past order patterns",
      "Contractors will commit to a monthly plan instead of buying when needed."),
    I("NEAR", "HDB Move-In Kit", "Everything a new flat owner needs to hang, fix and assemble, in one box.",
      "New HDB and BTO owners", "One box instead of 20 marketplace searches.", "Bundle priced above the sum of parts' convenience value",
      "Steady stream of BTO key collections.", ["BUNDLE_UNBUNDLE", "SEGMENT"], ["value_proposition", "customer"],
      "Value proposition: range -> curated bundle", "Kits matched to specific BTO flat layouts",
      "New owners prefer a curated kit over picking items themselves."),
    I("NEAR", "Review-Powered Buying Guides", "Honest guides built from thousands of real customer reviews.",
      "DIY buyers comparing tools", "Know which tool actually lasts in Singapore's humidity.", "Affiliate and own-store sales from guide traffic",
      "Marketplace search is crowded; trust is scarce.", ["BLESSING_IN_DISGUISE"], ["channel", "key_resources"],
      "Key resources: idle review data -> content channel", "Reviews become the product, not a footnote",
      "Buyers will trust a seller's guide enough to buy off-marketplace."),
    I("STRETCH", "Tool Library Subscription", "Borrow pro-grade tools by the weekend instead of buying them.",
      "Condo and HDB residents with little storage", "Use a SGD 600 drill for SGD 15.", "Monthly membership plus per-borrow fees",
      "Small flats, occasional DIY, sustainability interest.", ["SERVITISE", "DISTANT_ANALOGY"], ["revenue_model", "value_proposition"],
      "Borrowed from libraries and car-sharing", "Existing inventory reused as a rental fleet",
      "Enough members will borrow often enough to cover wear and loss."),
    I("STRETCH", "Supplier-Sponsored Trials", "Brands pay us to put new tools in contractors' hands for a week.",
      "Tool brands entering Singapore", "Real trial feedback from local pros.", "Brands pay per trial and per review",
      "Brands struggle to get noticed on marketplaces.", ["INVERT_WHO_PAYS"], ["revenue_model", "partners"],
      "Payer: end buyer -> supplier", "Contractor customer list sold as a trial network",
      "Brands value trial feedback enough to pay for it."),
    I("STRETCH", "Facilities Fix-It Account", "One account for every small fix across a property portfolio.",
      "Property and facilities managers", "One supplier, one invoice, parts plus installer.", "B2B account with monthly invoicing and installer margin",
      "Managers are short-staffed and juggle many vendors.", ["SHIFT_CUSTOMER", "BUNDLE_UNBUNDLE"], ["customer", "channel"],
      "Customer: DIY buyers -> facilities managers", "Parts bundled with the trusted installer network",
      "Facilities managers will switch from their current vendors."),
    I("FAR", "Repair Confidence Score", "A rating that tells condo buyers how fixable a unit really is.",
      "Home buyers and property agents", "Know the true upkeep cost before you buy.", "Per-report fees paid by agents and buyers",
      "Ageing condos and rising repair costs.", ["DISTANT_ANALOGY", "SHIFT_CUSTOMER"], ["value_proposition", "customer", "revenue_model"],
      "Borrowed from credit scores", "Hardware repair data turned into a property risk score",
      "Agents will pay for a fixability report."),
    I("FAR", "Hardware for Hire Robots", "Rent a small fleet of maintenance robots to condos by the month.",
      "Condo management councils (MCSTs)", "Gutters, solar panels and facades checked without scaffolding.", "Robots-as-a-service monthly contract",
      "Labour shortage in building maintenance.", ["SERVITISE", "SHIFT_CUSTOMER", "DISTANT_ANALOGY"],
      ["value_proposition", "key_resources", "customer"], "Business redefined from selling tools to selling maintenance outcomes",
      "Selling outcomes instead of tools", "MCSTs will trust robots for routine inspections."),
  ],
  B: [
    I("NEAR", "SME Alert Watch", "We watch your security alerts so you don't have to.",
      "SMEs with 10–50 staff", "A security person on call, without hiring one.", "Fixed monthly fee per company",
      "Rising scams and ransomware against SMEs.", ["SERVITISE", "SEGMENT"], ["revenue_model", "customer"],
      "Revenue model: hourly -> monthly service", "Alert triage at a price an SME can say yes to",
      "SMEs will pay monthly for something they cannot see."),
    I("NEAR", "Grant-Ready Security Pack", "Security assessments packaged to fit government grant paperwork.",
      "SMEs applying for digitalisation grants", "Security work that's partly paid for.", "Fixed-price package",
      "Grants exist but SMEs find the paperwork hard.", ["BUNDLE_UNBUNDLE"], ["value_proposition", "channel"],
      "Value proposition: advice -> grant-aligned package", "The paperwork is the product",
      "Grant alignment is a strong enough reason to buy now."),
    I("NEAR", "Phishing Drill Kit", "Monthly fake-phishing drills with a 5-minute lesson for staff.",
      "Office-based SMEs", "Staff who spot scams before they click.", "Per-seat monthly subscription",
      "Scam awareness is a national priority.", ["SEGMENT", "SERVITISE"], ["value_proposition", "revenue_model"],
      "Value proposition: assessments -> ongoing training", "Drills localised to Singapore scam patterns",
      "Owners will see enough value to renew after 3 months."),
    I("STRETCH", "Insurer-Paid Security Checks", "Cyber insurers pay for SME security checks to lower their risk.",
      "Cyber insurers and brokers", "Fewer claims from better-protected clients.", "Insurer pays per assessment",
      "Cyber insurance is growing but SME risk is hard to price.", ["INVERT_WHO_PAYS"], ["revenue_model", "partners"],
      "Payer: SME -> insurer", "Security checks as an underwriting input",
      "Insurers will pay for third-party checks."),
    I("STRETCH", "AI Security Copilot for MSPs", "An AI assistant that helps small IT shops handle security tickets.",
      "Small IT managed service providers", "Their technicians handle security like specialists.", "Per-technician SaaS licence",
      "MSPs are asked about security but lack specialists.", ["SHIFT_CUSTOMER"], ["customer", "channel"],
      "Customer: SMEs -> the IT providers who serve them", "Selling to the people SMEs already trust",
      "MSPs will pay for a tool rather than hire."),
    I("STRETCH", "Breach Fire-Drill Days", "Half-day simulated breach exercises for management teams.",
      "SME owners and leadership teams", "Know who does what before a real incident.", "Per-workshop fee",
      "Boards are asked about cyber readiness.", ["DISTANT_ANALOGY"], ["value_proposition", "channel"],
      "Borrowed from fire drills", "Security taught as a rehearsed drill, not a report",
      "Leaders will give up half a day for it."),
    I("FAR", "Cyber Hygiene Rating for Landlords", "A security rating that commercial landlords give their tenants.",
      "Commercial landlords and co-working operators", "Safer shared networks and a selling point for tenants.", "Landlord subscription across all tenants",
      "Shared buildings share network risk.", ["INVERT_WHO_PAYS", "SHIFT_CUSTOMER", "DISTANT_ANALOGY"],
      ["customer", "revenue_model", "channel"], "Borrowed from hygiene grades for food stalls", "Landlords distribute and pay for tenant security",
      "Landlords see tenant security as their problem."),
    I("FAR", "Scam Shield for Families", "An AI that screens calls and messages for elderly parents.",
      "Adult children of elderly parents", "Peace of mind that parents won't be scammed.", "Family subscription",
      "Scams targeting seniors are a major public concern.", ["SHIFT_CUSTOMER", "BLESSING_IN_DISGUISE"],
      ["customer", "value_proposition"], "Customer: businesses -> families", "Security-ops thinking applied to a household",
      "Families will install and pay for monitoring on a parent's phone."),
  ],
};

function parseIdea(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^(\w+): (.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function transformIdea(vars: Record<string, string>, push: boolean): IdeaFields {
  const p = parseIdea(vars.idea);
  const ops = (p.operators ?? "").split(", ").filter((o) => /^[A-Z_]+$/.test(o)) as IdeaFields["operators"];
  const blocks = (p.blocks_mutated ?? "").split(", ").filter((b) => /^[a-z_]+$/.test(b)) as IdeaFields["blocks_mutated"];
  const order = ["NEAR", "STRETCH", "FAR"] as const;
  const d = (order as readonly string[]).includes(p.distance) ? (p.distance as IdeaFields["distance"]) : "STRETCH";
  const idx = order.indexOf(d);
  return {
    name: push ? `${p.name} Unleashed` : `${p.name} Lite`,
    pitch: push ? `${p.pitch} Now as a platform others build on.` : `${p.pitch} Starting with 10 pilot customers.`,
    target_customer: p.target_customer,
    value_proposition: p.value_proposition,
    revenue_model: push ? `${p.revenue_model}, plus a cut of partner revenue` : `${p.revenue_model}, run manually at first`,
    why_now: p.why_now,
    operators: push ? [...new Set([...ops, "DISTANT_ANALOGY" as const])] : ops,
    blocks_mutated: push ? [...new Set([...blocks, "partners" as const])] : blocks,
    mutation_note: push ? "Opened the model to partners (platform play)" : "Narrowed to a concierge pilot",
    distance: push ? order[Math.min(idx + 1, 2)] : d,
    core_twist: p.core_twist,
    riskiest_assumption: push ? "Partners will build on the platform." : `${p.riskiest_assumption} (tested with 10 pilot customers)`,
  };
}

export async function mockResponse(promptId: string, vars: Record<string, string>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 700)); // feel like a real call
  const path: "A" | "B" =
    promptId.endsWith("pathB") || /Path B|Aspiring/i.test(vars.path_label ?? "") || /security/i.test(vars.summary ?? "")
      ? "B"
      : "A";

  switch (promptId) {
    case "intake_next_pathA":
    case "intake_next_pathB": {
      // M3 demo: probe once on a short typed answer, the way the real prompt is told to.
      const last = [...(vars.transcript ?? "").matchAll(/^Q\d+ \[(.*?)\]: (.*)\nA\d+: (.*)$/gm)].at(-1);
      const probesUsed = (vars.transcript ?? "").match(/\[probe on:/g)?.length ?? 0;
      if (vars.probing_rule && Number(vars.probes_left) > 0 && probesUsed === 0 && last && !last[1].startsWith("probe on:")) {
        const answer = last[3];
        const wasText = !QUESTIONS[path].some((q) => q.question === last[2] && q.input_type !== "text");
        if (wasText && answer !== "[skipped]" && answer.length < 60)
          return {
            done: false,
            topic: last[1],
            question: `You said "${answer}". Can you tell me about a specific time when that happened?`,
            input_type: "text",
            options: [],
            why_asking: "A real story tells us more than a label.",
            is_probe: true,
            probe_reason: `"${answer}" is short and general; a concrete example shows what is really going on.`,
          };
      }
      const n = Number(vars.questions_asked);
      const list = QUESTIONS[path];
      if (n >= list.length)
        return { done: true, topic: "", question: "", input_type: "text", options: [], why_asking: "", is_probe: false, probe_reason: "" };
      return list[n];
    }
    case "observations_insights":
      return INSIGHTS[path];
    case "hmw_draft":
      return { statements: HMW[path] };
    case "intake_summary":
      return { summary: SUMMARY[path] };
    case "baseline_blocks":
      return BASELINE[path];
    case "mutate_generate":
      return { ideas: IDEAS[path] };
    case "idea_push_further":
      return transformIdea(vars, true);
    case "idea_make_practical":
      return transformIdea(vars, false);
    default:
      throw new Error(`No demo response for prompt "${promptId}"`);
  }
}
