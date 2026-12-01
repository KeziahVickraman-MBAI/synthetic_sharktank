# UI refresh — 2026-12-01

Implemented the approved pitch-room direction on branch `ui/pitch-room-refresh`:
- Warm reading surfaces, navy brand framing, restrained teal controls.
- Three-stage progress overview; task-based confirmation labels.
- Compact pitch boards with expandable details and one selection control.
- Static judge waiting panel; product rationale before the optional final scorecard.

Verification: ESLint and production build pass. Browser visual and interactive checks remain unverified: browser host unavailable; native computer-use permission not granted.

## Before the tank introduction

Added `/welcome` with an adapted, attributed Double Diamond diagram, expandable judge introductions, and URL-based mentor/TV presentation toggle. Home start and example actions route through the introduction, preserving condition/demo parameters. Full-flow navigation now follows the four diamond stages; scoring-only navigation stays separate. Production build and lint verified; browser visual/interactivity QA remains unavailable in this session.
