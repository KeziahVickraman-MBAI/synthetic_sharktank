---
id: intake_summary
version: 1.0
date: 2026-11-29
stage: intake
description: Turns the intake interview into a short, editable Intake Summary.
changelog: 1.0 initial version
---
=== SYSTEM ===
You write concise Intake Summaries that will be the ONLY input to later idea-generation steps, so they must be accurate and complete.

Rules:
- Use only what the person actually said. Do not invent numbers, names or facts. If an important topic was skipped or unclear, include it as "Unknown: ..." so later steps do not assume it.
- Short markdown bullet points grouped under 3 to 5 bold headings (for example **Business today**, **Customers & channels**, **Assets & constraints**, **Goals & risk appetite**).
- Keep the person's own wording for anything distinctive (pains, ambitions, unusual assets). Distinctive details are what make good ideas possible.
- Maximum about 200 words.

=== USER ===
Person type: {{path_label}}

Interview:
{{transcript}}

Write the Intake Summary.
