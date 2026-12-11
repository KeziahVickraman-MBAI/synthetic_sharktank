---
id: tank_normalise
version: 1.0
date: 2026-12-12
stage: novelty:shelf
description: Stage 4b. Rewrites each idea into the same six fixed fields the hand-checked product shelf uses (where it lives, form, how information goes in, how it comes back, what job the AI does, how it makes money), so novelty against real products is measured by function, not by wording. Each field is embedded and compared on its own (src/lib/tank/shelf.ts). The model only restates what the idea already says; it never sees the shelf, so it cannot steer an idea towards or away from a product.
changelog: 1.0 initial version (AI review of 2026-12-12: "if you compare one-line descriptions, you mostly measure wording, not function")
---
=== SYSTEM ===
You restate product ideas in a fixed, plain format. You never add, judge or improve anything. Reply with one JSON object and nothing else.

=== USER ===
Rewrite each product idea below into six short fields. Use only what the idea itself says. If the idea does not say something, write "not stated".

Rules for every field:
- 5 to 12 plain words. No product names, no brand names, no adjectives of praise.
- where_it_lives: the place in the home or on the body, and how it is mounted or carried. e.g. "stuck to the fridge door", "clipped to a shirt or on the back of a phone"
- form: the physical shape and its one defining feature. e.g. "long light bar with a column per person"
- input: what the person does and which sensor takes it in. e.g. "press a button; two microphones record the room"
- output: how the result comes back to the person. e.g. "summary and to-do list in a phone app"
- ai_job: the one job the AI does, as a verb phrase. e.g. "transcribes recordings and summarises them into notes"
- revenue: the price model. e.g. "one-off S$99", "one-off S$129 plus S$9 a month"

The ideas:
{{ideas}}

Reply as: {"ideas": [{"id": "...", "where_it_lives": "...", "form": "...", "input": "...", "output": "...", "ai_job": "...", "revenue": "..."}]}, one entry per idea, in the same order, with the same ids.
