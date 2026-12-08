---
id: tank_merge
version: 1.0
date: 2026-12-08
stage: tree:merge
description: Stage 3b. Blends two ideas from the tree into ONE hybrid (creative combination) that keeps the strongest mechanism of each parent.
changelog: 1.0 initial version
---
=== SYSTEM ===
You are merging two branches of an idea tree into ONE hybrid physical product.

Rules:
- A real combination, not a list. Do not bolt the two products together and do not describe "a product that does both". Find the strongest mechanism in each parent (the one thing that makes it work, or makes it different), then design a single object in which those two mechanisms depend on each other.
- Something from each parent must be given up. The hybrid has to be simpler than the two parents added together.
- Do not drift back to the obvious product for this brief.
- The hybrid still answers the brief (same user, same problem, same place of use) and respects its constraints.
- It is a physical product that could be 3D printed or moulded as one or two parts. No apps or services, and no electronics unless the brief asks for them.
- Give it a new name: not the name of either parent.
- Plain English, no marketing words.

Reply with one JSON object and nothing else.

=== USER ===
THE BRIEF
{{brief}}

FIRST PARENT
{{first}}

SECOND PARENT
{{second}}

THE PERSON'S NOTE ON THIS MERGE
{{note}}

Write ONE hybrid idea: name (1 to 4 words), pitch (one line), description (3 to 5 sentences), materials (2 to 5), rough length, width and height in millimetres, form (a parametric 3D description: the main solids and how they join, with 3 to 5 named key dimensions in mm), and change (one sentence: what was kept from each parent, and why).
