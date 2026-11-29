# Build spec part 1b: Data sources to call and cite

This file extends ideation_part1.md. It lists the external data sources the platform
should use in Stage 2 (Context pull), Stage 4 (Shark Tank judges) and Stage 6
(Prototype). Every claim drawn from these sources must be tagged RETRIEVED with its
source URL, as defined in part 1.

There are two kinds of source:
- Type 1, direct APIs: called by our server code, returning structured data.
- Type 2, trusted websites: reached through the Anthropic web search tool,
  restricted to specific domains for each judge.

Last checked: November 2026. Verify every endpoint before building, because
government sites and grant names change (see the EDGE Grant note below).

---

## Type 1: Direct APIs

### 1. ACRA company data (data.gov.sg), both paths
- What it is: Singapore's register of business entities, free under the Singapore
  Open Data Licence, updated monthly. Records include entity status (live, struck
  off, etc.), registration date and primary and secondary SSIC industry codes.
- Collection page: https://data.gov.sg/dataset/acra-information-on-corporate-entities
- Full register dataset:
  https://data.gov.sg/collections/1/datasets/d_3f960c10fed6145404ca7b821f263b87/view
- API pattern:
  https://data.gov.sg/api/action/datastore_search?resource_id=<dataset_id>
- An optional data.gov.sg API key gives higher rate limits.
- How we use it:
  - Count live companies under a given SSIC code to show how crowded an industry
    is. Feeds the Copycat Competitor judge.
  - Count new registrations by year to show whether an industry is growing.
  - Show survival context: across the full register, roughly 70% of entities are
    deregistered. Feeds the Skeptical CFO judge.
- Note: the datasets are large (the full register is about 2 million rows). Query
  with filters, or download once and cache locally, rather than pulling everything
  on every run.

### 2. SingStat Table Builder, both paths
- What it is: about 2,000 statistical tables from 70 Singapore public agencies, with
  API access for all tables.
- Developer overview:
  https://developer.tech.gov.sg/products/categories/data-and-apis/singstat-apis/overview
- Table Builder: https://go.gov.sg/tablebuilder
- How we use it:
  - Path A: retail sales trends and online sales share. Feeds the CFO and the
    Marketplace Rival judges.
  - Path B: information and communications industry growth figures. Feeds the CFO
    judge.
- Note: find the specific table IDs during Phase 2 and store them in a config file.

### 3. Security threat data, Path B (from general knowledge, verify before use)
- US National Vulnerability Database (NVD) CVE API:
  https://services.nvd.nist.gov/rest/json/cves/2.0
- CISA Known Exploited Vulnerabilities catalogue (JSON feed):
  https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- How we use them: give the AI Skeptic and SME Buyer judges current, concrete
  threat context, for example "these vulnerabilities in common SME software are
  being actively exploited".

### 4. Hacker News search (Algolia), Path B (from general knowledge, verify before use)
- API: https://hn.algolia.com/api/v1/search?query=<terms>
- Free, no key needed.
- How we use it: see what tech founders are building and discussing, to test
  whether an idea is already crowded. Feeds the Originality judge.

---

## Type 2: Trusted websites via web search

Restrict the web search tool to the listed domains for each purpose.

### 5. Cyber Security Agency of Singapore (CSA), Path B
- Domain: csa.gov.sg
- Key pages:
  - SG Cyber Safe Programme: https://www.csa.gov.sg/sgcybersafe
  - CISO-as-a-Service:
    https://www.csa.gov.sg/our-programmes/support-for-enterprises/sg-cyber-safe-programme/cybersecurity-certification-for-organisations/ciso-as-a-service-to-develop-cybersecurity-health-plan/
  - Cyber Essentials mark:
    https://www.csa.gov.sg/our-programmes/support-for-enterprises/sg-cyber-safe-programme/cybersecurity-certification-scheme-for-organisation/cyber-essentials/certification-for-the-cyber-essentials-mark
  - EDGE Grant cybersecurity solutions:
    https://www.csa.gov.sg/our-programmes/support-for-enterprises/psg-cybersecurity-solutions/
- Key facts found (November 2026):
  - CSA's CISO-as-a-Service scheme offers eligible SMEs up to 70% co-funding for
    cybersecurity consultancy.
  - The Cyber Essentials mark is aimed at SMEs and now covers classical, cloud,
    operational technology (OT) and AI security.
- How we use it: Regulator and SME Buyer judges for Path B. Also an idea seed:
  businesses that help SMEs achieve Cyber Essentials certification, especially the
  new AI security measures.

### 6. IMDA SMEs Go Digital and Enterprise Singapore, both paths
- Domains: imda.gov.sg, enterprisesg.gov.sg
- IMPORTANT: the EDGE Grant replaced the Productivity Solutions Grant (PSG) as of
  30 September 2026. Do not hardcode "PSG" anywhere in prompts or UI text. Always
  retrieve current grant names and terms live.
- How we use it: funding options in Stage 6 cost estimates and in the CFO judge's
  assessment.

### 7. Personal Data Protection Commission (PDPC), both paths
- Domain: pdpc.gov.sg
- How we use it: Regulator judge, for any idea that collects or processes customer
  data.

### 8. GoBusiness Singapore, both paths
- Domain: gobusiness.gov.sg
- How we use it: licensing and setup requirements in Stage 6 prototypes and the
  Operations Manager judge.

---

## Sources to avoid
- Do NOT scrape Shopee, Lazada or other marketplaces. It breaks their terms of
  service and fails unpredictably. For Path A competitor context, use web search
  for marketplace trends and the e-commerce teammate's firsthand knowledge,
  recorded as a human input.
- Do NOT rely on the model's memory for grant names, amounts or regulations. Tag
  any such claim ASSUMED unless retrieved.

---

## Judge-to-source mapping

| Judge | Primary sources |
|---|---|
| Skeptical CFO | SingStat (1, 2), ACRA survival figures (1), EDGE Grant info (6) |
| Customer persona | Web search grounded in the Context Brief |
| Regulator | CSA (5) for Path B, PDPC (7) for both |
| Copycat competitor | ACRA company counts by SSIC code (1) |
| Operations manager | GoBusiness (8) |
| Originality judge | Hacker News search (4), ACRA counts (1), general web search |
| Marketplace rival (Path A) | SingStat retail data (2), web search on marketplace trends |
| Key supplier (Path A) | General web search |
| SME buyer (Path B) | CSA co-funding info (5), threat data (3) |
| AI skeptic (Path B) | Threat data (3), Hacker News search (4) |

---

## Implementation notes
- Store all source URLs, domain allowlists and dataset or table IDs in a single
  config file (for example /config/sources.ts) so we can change them without
  touching prompts.
- Cache API responses locally during a session to save time and avoid rate limits.
- Log every external call in the run log: timestamp, source, query and a short
  summary of what came back.
- If a source fails or returns nothing, the judge must say so and tag the related
  claims ASSUMED or UNCERTAIN. Never let the model fill gaps silently.
- In the exported Markdown report, add a "Sources used" section listing every URL
  retrieved during the session, so the team can cite them in the final report.
- Build order: add these sources in Phase 2, alongside the Context pull and the
  tournament.
