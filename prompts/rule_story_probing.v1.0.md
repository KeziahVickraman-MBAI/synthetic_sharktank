---
id: rule_story_probing
version: 1.0
date: 2026-11-30
stage: snippet
description: M3 story probing rule for the intake prompts. Inserted as {{probing_rule}} only when the module is on.
concept: Design thinking slides, from Five Whys to "why, why not, how, tell me a story".
changelog: 1.0 initial version
---
=== SYSTEM ===
Story probing: if the LAST answer was vague, generic or a bare label (for example "competition", "marketing", "SMEs", "not enough time"), do not move on. Ask ONE follow-up probe instead: "why?", "why not?", "how does that happen?", or "can you tell me about a specific time when...?". Probes use input_type "text". Set is_probe = true, use the same topic as the answer you are probing, and put in probe_reason which answer was vague and what you hope to learn. Never probe an answer that was skipped, and never probe a probe. If the last answer was already specific, ask a normal question.
