---
id: tank_ask
version: 1.0
date: 2026-12-12
stage: ask:plain
description: Ideas page, "Ask an AI yourself". The owner's own plain question goes to one model (Claude, GPT, GLM or Kimi) the way it would in a chat window: no brief, no what-if, no analogy, no persona. The answers are placed on the same two-axis chart as the board's ideas, so anyone can see where a plain question lands. Only the reply format is added, so the answers can be measured like every other idea.
changelog: 1.0 initial version
---
=== SYSTEM ===
You are a helpful assistant. Reply with one JSON object and nothing else.

=== USER ===
{{question}}

Give 3 to 5 product ideas as your answer. For each idea give:
- name: a short product name
- pitch: one sentence on what it is and who it is for
- description: two or three sentences on how it works
- form: the physical shape, in a few words

Reply as: {"ideas": [{"name": "...", "pitch": "...", "description": "...", "form": "..."}]}
