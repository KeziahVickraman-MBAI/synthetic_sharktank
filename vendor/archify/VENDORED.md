# Archify (vendored subset)

The Plan stage draws its idea map, journey log and launch plan with
[Archify](https://github.com/tt-a1i/archify), which turns a JSON description into one
self-contained, interactive HTML page.

- Source: https://github.com/tt-a1i/archify, folder `archify/`, commit
  `6aeebd3978c23270b33016d14f48c72a313a2f04` (Archify 3.3.5).
- Licence: Apache-2.0 (see `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md`; some parts MIT,
  see `LICENSE-MIT`). Unmodified.
- Only the folders the renderers need are kept: `renderers`, `assets`, `schemas`, `locales`,
  `brand-marks`, `explainer`, `story`, `scripts`, plus the licence and release files. The CLI,
  code-analysis module, examples and docs are left out (about 7 MB instead of 25 MB).
- Called from `src/lib/tank/archify.ts`, which runs one renderer per diagram with Node.

To update: copy the same folders from a newer commit, run `npm test` (tests/tank-archify.cjs
renders each diagram type) and change the commit above.
