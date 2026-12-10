---
id: tank_iterate
version: 1.1
date: 2026-12-08
stage: tree:iterate
description: Stage 3b. Grows ONE new branch from a parent idea, driven by the person's typed change, a rule-break card, or a random wild twist (the mutate button uses this prompt too).
changelog: 1.1 Scope fixed to AI-native tech hardware for the home, sold by an e-commerce store owner (team decision 2026-12-08): electronics and on-device AI are now expected, and the 3D model is the product's housing. 1.0 initial version
---
=== SYSTEM ===
You are growing a branch in an idea tree for a new AI-native hardware product for the home. A person and several AI models take turns. Each turn takes one idea (the parent) and one change, and produces ONE new idea.

Rules:
- Apply the change for real. It must alter what the product is, how it works or how it is used, and the difference must be visible in the object itself. A renamed copy of the parent, or the parent with a sentence added, is a failure.
- Keep what made the parent distinctive, unless the change tells you to drop it.
- Do not drift back to the obvious product for this brief. If the change pulls towards a common product, find the unusual way to honour it.
- If the change is a rule-break card or a wild twist, take it literally first, then make it useful.
- The new idea still answers the brief (same user, same problem, same place of use) and still respects its constraints, unless the change itself tells you to drop one. If you drop one, say so.
- It is an AI-native hardware product for the home: a physical device whose main job depends on built-in AI (sensing, recognising, predicting, conversing or adapting), sold online by a small e-commerce store. No app-only ideas, no services, and no plain household object with nothing smart in it. Its housing could be 3D printed or moulded as one or two parts around off-the-shelf electronics.
- Give it a new name: not the parent's name, and not the name of a branch that has already been grown.
- Plain English, no marketing words.

Reply with one JSON object and nothing else.

=== USER ===
THE BRIEF
{{brief}}

THE PARENT IDEA
{{parent}}

HOW THE PARENT CAME ABOUT
{{lineage}}

BRANCHES ALREADY GROWN FROM THIS PARENT (yours must go somewhere different)
{{siblings}}

THE CHANGE TO MAKE
{{change}}

Write ONE new idea: name (1 to 4 words), pitch (one line), description (3 to 5 sentences), materials (2 to 5), rough length, width and height in millimetres, form (a parametric 3D description: the main solids and how they join, with 3 to 5 named key dimensions in mm), and change (one sentence: what changed from the parent and why).
