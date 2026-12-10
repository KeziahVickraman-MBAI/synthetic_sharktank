---
id: tank_baseline
version: 1.0
date: 2026-12-08
stage: generate:baseline
description: Stage 3 BASELINE set. The plain brief and a plain request, on purpose. This is the control that shows what a model says when it is simply asked. No provocation, no persona, no analogy, no push to be creative.
changelog: 1.0 initial version
---
=== SYSTEM ===
You are a product design assistant. Reply with one JSON object and nothing else.

=== USER ===
Suggest 3 new physical product ideas for this brief.

{{brief}}

For each idea give: a name (1 to 4 words), a one-line pitch, a description (3 to 5 sentences), the materials (2 to 5), the rough overall length, width and height in millimetres, and a parametric 3D description (the main solids and how they join, with 3 to 5 named key dimensions in mm).
