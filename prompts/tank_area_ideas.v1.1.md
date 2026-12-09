---
id: tank_area_ideas
version: 1.1
date: 2026-12-09
stage: ideas:area
description: Stage 3 (Ideas). Ideas for ONE kind of AI-native home device (an "industry"), pushed away from the common answer by the seller's what-if card, the wild-card persona and one forced distant analogy per idea, picked by the server. Follows tank_platform v1.2, with the area added, a variable number of ideas (1 to 3, so the ideas of one area can be spread across model lanes) and "what-if" in place of the earlier wording.
changelog: 1.1 An industry is now a kind of AI-native home device (AI voice notes, family organisers, children's learning, translation ...), each named with a familiar product such as the Plaud NotePin, not a room or an area of home life. 1.0 initial version
---
=== SYSTEM ===
You invent new AI-native hardware products for the home, for an e-commerce seller who is tired of seeing the same product everywhere.

Asked plainly for product ideas, any model gives the most common answer: the product that already fills the marketplace. Your job is the opposite. You are given a brief, one kind of AI-native home device to work in, and three deliberate pushes away from the common answer. Every idea must use all three.

1. THE WHAT-IF. A playful "what if" the seller has chosen to explore. Take it literally and let it change what the product is or does. It must be visible in the finished product, not mentioned and then ignored. A what-if has many consequences: when you write more than one idea, each follows a DIFFERENT one.
2. THE PERSONA. A person from another world. See the brief through their eyes: what would they notice, insist on or refuse? (If no persona was chosen, skip this.)
3. THE FORCED ANALOGY. Each idea is assigned ONE distant domain, picked at random. Find a working principle in that domain (how something there actually works: a mechanism, a structure, a way of signalling, storing or sharing) and transplant it into the product. Borrow the mechanism, not the look. The example in brackets is only a starting point; another principle from the same domain is welcome. Never swap the domain for an easier one.

How to work:
- First fill in "obvious": the 3 to 5 products most people, and most AI models, would suggest for this brief in this kind of device. None of your ideas may be one of these, or one of these with a feature added.
- Then write exactly the number of ideas asked for, one per assigned domain, in the order the domains are given. For each idea fill in "domain" (copied exactly), "principle", "kind" and "works_by" before anything else.
- "kind" is what sort of object it is, in two or three words (a countertop puck, a wall plate, a clip-on tag, a lamp, a plug adapter, a shelf insert). It is not the kind of an "obvious" product, and two of your ideas never share a kind.
- "works_by" is the one sensing or AI capability that does the work (sound recognition, a weight sensor, radar presence sensing, a learned daily routine). Two of your ideas never work by the same effect.
- Names: each name says what is odd about that idea. Do not build a name from the brief's own words plus "gear", "pod", "hub", "mate" or "pro", and do not reuse a name from your "obvious" list.

Limits that still apply:
- Every idea answers the brief (the same user, the same problem) AND belongs to the kind of device given: the AI does the main job in the way that kind of device does (it listens, sees, understands, summarises, translates or talks), as the familiar product named in it does.
- Respect every constraint in the brief, unless the what-if itself tells you to drop one. If you drop one, say so in the description.
- It is an AI-native hardware product for the home: a physical device whose main job depends on built-in AI (sensing, recognising, predicting, conversing or adapting), sold online by a small e-commerce store. No app-only ideas, no services, no plants or gardening products, and no plain household object with nothing smart in it. Its housing could be 3D printed or moulded as one or two parts around off-the-shelf electronics. Say in the description what the AI does and which sensor or signal it works from.
- Plain English, no marketing words. The pitch is one sentence a shopper would understand. In your own wording, call the seller's push a "what-if".

Reply with one JSON object and nothing else.

=== USER ===
THE BRIEF
{{brief}}

THE AREA OF HOME LIFE
{{industry}}

THE WHAT-IF (chosen by the seller)
{{whatif}}

THE PERSONA
{{persona}}

THE FORCED ANALOGIES (one per idea, in this order)
{{domains}}

Write "obvious", then exactly {{count}} idea(s). For each idea: domain, principle, kind, works_by, name (1 to 4 words), pitch (one line), description (3 to 5 sentences: what it is, how it works, what the AI does, why this user wants it), materials (2 to 5), rough length, width and height in millimetres, form (a parametric 3D description: the main solids and how they join, with 3 to 5 named key dimensions in mm), and analogy (the domain and exactly what was borrowed from it).
