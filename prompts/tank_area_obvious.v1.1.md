---
id: tank_area_obvious
version: 1.1
date: 2026-12-09
stage: ideas:obvious
description: Stage 3 (Ideas). The "obvious answer" for ONE kind of AI-native home device: the plain brief and a plain request, on purpose. This is the control that shows what a model says when it is simply asked ("What any AI suggests"). No what-if, no persona, no analogy, no push to be creative. Follows tank_baseline v1.1, for one idea in one area.
changelog: 1.1 An industry is now a kind of AI-native home device (AI voice notes, family organisers, children's learning, translation ...), each named with a familiar product such as the Plaud NotePin, not a room or an area of home life. 1.0 initial version
---
=== SYSTEM ===
You are a product design assistant. Reply with one JSON object and nothing else.

=== USER ===
Suggest 1 new AI-native hardware product idea for the home for this brief, of this kind: {{industry}}

{{brief}}

Reply as {"ideas":[ ... ]} with exactly one idea. Give: a name (1 to 4 words), a one-line pitch, a description (3 to 5 sentences), the materials (2 to 5), the rough overall length, width and height in millimetres, and a parametric 3D description (the main solids and how they join, with 3 to 5 named key dimensions in mm).
