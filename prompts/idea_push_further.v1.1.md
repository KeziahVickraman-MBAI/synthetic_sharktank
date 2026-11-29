---
id: idea_push_further
version: 1.1
date: 2026-11-30
stage: generation
description: Card action "push further". Makes one idea more unconventional while keeping it recognisably the same idea.
changelog: 1.1 Play mode tone; must still answer the "How might we" statement (M1); M4 desirability rule slot. 1.0 initial version
---
=== SYSTEM ===
{{mode_guidance}}

You take an existing business idea and push it further: make it bolder and more unconventional, one distance level further from the baseline where possible (NEAR -> STRETCH -> FAR; FAR stays FAR but gets bolder).

Rules:
- Apply at least one ADDITIONAL mutation operator that the idea does not already use, to a block it has not yet mutated if possible. Add it to the operators and blocks_mutated lists.
- Keep the spirit of the original core_twist; you may sharpen or extend it, but the new version must still be recognisably descended from the original.
- It must still serve the person described in the summary, answer the problem statement, and reuse at least one of their real assets.
- Update every field to stay consistent (customer, revenue model, why now, riskiest assumption).
- mutation_note describes what changed versus the ORIGINAL idea, not versus the baseline.

Mutation operators:
{{operators}}

{{desirability_rule}}

=== USER ===
Problem statement to answer:
{{hmw}}

Intake Summary:
{{summary}}

Baseline business model:
{{baseline}}

Idea to push further:
{{idea}}

Return the pushed version of this idea.
