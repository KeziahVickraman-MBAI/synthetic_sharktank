# Synthetic Shark Tank – Build Prompt

Paste the prompt below into your coding assistant. After each build, run the improvement loop at the end.

## The prompt

You are helping build **Synthetic Shark Tank**, a web platform that helps product sellers come up with new physical product ideas that avoid regression to the mean (AI outputs drifting towards whatever is most common in training data). The platform must make the following principles visible to the user at every stage.

### Stage 1: Guided ideation (questionnaire)

- Walk the user through a short questionnaire: target user, problem, context of use, constraints, budget.
- Turn their answers into a structured product brief (JSON).

### Stage 2: Foolishness stage (play, after March's Technology of Foolishness)

- Before any generation, show the user at least three "rule-break" cards, for example: change the goal, ignore a usual constraint, use the product in an absurd environment, borrow from an unrelated field.
- The user must pick or write at least one. Save it as a "provocation" in the brief.
- Add a "wild card" button that generates eccentric personas (e.g. a Star Trek engineer, a 1920s toymaker) to reframe the brief.

### Stage 3: Multi-model generation

- Send the brief to three models in parallel: Claude, GPT, and an open-weight model (via API keys stored in environment variables).
- Generate two sets per model: a BASELINE (plain brief, no provocation) and a PLATFORM set (brief + provocation + persona + one forced distant analogy from another domain, after Boden's transformational creativity).
- Each option includes: name, one-line pitch, description, materials, rough dimensions, and a parametric 3D description.

### Stage 3b: The Idea Tree (human-AI iteration, like GitHub branches made visual)

- Show the first three ideas as seeds at the root of a living, visual tree, not a list.
- Each idea card has an "Iterate" button. The user types the changes they want (or picks a rule-break card), and the models grow a new branch from that idea.
- Branch: any idea can split into several directions. Merge: the user can drag two branches together to blend them into a hybrid idea (creative combination).
- Every node shows a small thumbnail of its 3D render plus its novelty score, so users can see at a glance which branches are drifting back to the obvious (shown cooler or faded) and which are breaking new ground (shown glowing or brighter).
- Rewind: click any earlier node to fork from it. Nothing is ever lost.
- Label each branch with who drove it (human edit, AI model, rule-break card) so the human-AI collaboration is visible.
- Playful touches: a "mutate" button for a random wild twist, and a "prune" gesture to close dead ends.
- Export the full tree as an image and as JSON. It doubles as a presentation exhibit showing how the idea evolved.

### Stage 4: Divergence and novelty scoring

- Embed every option and compute (a) the distance from the baseline centroid and (b) the pairwise diversity within each set.
- Show a visual map (scatter plot) with baseline ideas clustered and platform ideas spread out.
- Highlight where the three models disagree, and push the rarest ideas to the top instead of the most common.

### Stage 5: Visual and 3D prototyping

- For each shortlisted option, generate a parametric CAD model (e.g. OpenSCAD or CadQuery) and render it in the browser (three.js).
- Let the user tweak key parameters with sliders.
- Export STL files for 3D printing, and always export a matched pair: the best BASELINE design and the best PLATFORM design, for side-by-side printing.

### Stage 6: Shark panel evaluation

- Load shark personas from a knowledge graph (nodes: shark, expertise, investment style, past deals, pet hates).
- Each shark scores every option against named frameworks: desirability, feasibility, viability (design thinking); market need (Drucker's sources of innovation); novelty (Boden's levels: combinational, exploratory, transformational).
- Include one mandatory "Contrarian Shark" whose job is to penalise anything generic or close to the baseline.
- Show the scores, the reasoning, and where the sharks disagree.

### Stage 7: Output

- Final report: the winning concept, scores, novelty evidence (the distance chart), and the side-by-side STL pair.
- Export the whole process as a downloadable skill (a markdown file with procedure, prompts and frameworks) so another agent can repeat it.

### Visual design system: "The Deep Tank"

Before writing any UI code, create a `DESIGN.md` file with the system below, then build every screen from it.

- **Concept:** a deep-ocean shark tank at night. Ideas float like bioluminescent creatures; the sharks glide in the dark at the edges. Calm, cinematic, premium, never cartoonish.
- **Colours:** abyss background #050B1A; deep navy panels #0B1A33; ocean blue surfaces #12305C; bioluminescent cyan accent #3EF2E0; coral highlight for warnings and the Contrarian Shark #FF6B5B; soft text #E6F1FF; muted text #7C93B5.
- **Glow rules:** novel ideas glow cyan (soft outer glow); ideas near the baseline fade to muted blue at 50% opacity. Glow is the main signal of novelty, used nowhere else.
- **Type:** headings in Space Grotesk (bold, slightly tight letter spacing); body text in Inter; scores and data in JetBrains Mono.
- **Shape and space:** 16px corner radius on cards; 8px spacing grid; generous whitespace; glassy panels (semi-transparent with backdrop blur and a 1px light border).
- **Motion (Framer Motion):** idea cards drift gently upwards when they appear; branches in the Idea Tree grow like kelp; sharks slide in from the side when judging. Every animation is 200–400ms with ease-out. No bouncing.
- **Background:** slow-moving particles (like plankton) and a faint light-ray gradient from the top, kept subtle so content stays readable.
- **Stack:** Tailwind CSS and shadcn/ui components, restyled with these tokens; three.js for the 3D viewer, with the same dark scene and a cyan rim light.
- **Build order:** make the landing page stunning first, then match every other screen to it.
- **Self-critique loop:** after each screen, take a screenshot, critique it as a senior product designer at Apple would, list the top three visual issues, and fix them before moving on.

### Technical requirements

- Simple stack: a Next.js or Streamlit front end, a Python back end for embeddings and CAD.
- Log every prompt, model, and output so results can be compared in the final presentation.
- Keep each stage modular so it can be improved on its own.

## Improvement loop (paste after each build)

> Review the current platform against these goals: (1) Do platform outputs measurably diverge from the baseline? (2) Is the play stage fun and easy, or does it feel like a form? (3) Do the sharks disagree in useful ways? (4) Are the 3D models printable without manual fixes? Propose the three highest-impact changes, implement them, and report what changed and the new diversity scores.

## Presentation tie-in

1. Concepts: creativity, regression to the mean, play, frameworks.
2. Our process: human whiteboarding and design thinking (meta level).
3. Platform walkthrough: stages 1 to 7.
4. Evidence: the diversity chart plus physical prints, baseline next to platform.
5. Reflection: where AI helped, where human intuition mattered.
