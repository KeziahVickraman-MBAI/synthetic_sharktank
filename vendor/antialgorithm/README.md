# antialgorithm (vendored)

Source: https://github.com/mankidev/antialgorithm, commit `573a3f0d07f40d5ed36ca72d6e36a3149e4edd59`. MIT License (see `LICENSE`).

Only the method is used, and only for the engine's idea generation (`prompts/tank_area_ideas.v1.5.md` and later):

- `SKILL.md` is the method, copied unchanged. The prompt carries the parts of it that apply to product ideas: name the default first and move off it, a seed from outside the model's own taste, a one-sentence reason from the brief, ideas that differ in kind, and "the escape becomes a default" (moves already used are listed and must not be repeated).
- The idea seed pools of `scripts/seed.py` (verb, constraint, scale, pressure, setting, anchor) are ported to `config/tank/antialgorithm.ts`. The region axis is left out: the brief already fixes the place.
- The move log of `scripts/moves.py` is kept in the session's run log (`ideas_made` events: `seeds`, `moves`), not in a file.

None of the Python scripts are run. The direct AI chat (`tank_ask`) and the "what any AI suggests" answers (`tank_area_obvious`) do NOT use this method, so the comparison with plain chatting stays fair.
