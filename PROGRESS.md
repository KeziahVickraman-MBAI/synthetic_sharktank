# UI refresh — 2026-12-01

Implemented the approved pitch-room direction on branch `ui/pitch-room-refresh`:
- Warm reading surfaces, navy brand framing, restrained teal controls.
- Three-stage progress overview; task-based confirmation labels.
- Compact pitch boards with expandable details and one selection control.
- Static judge waiting panel; product rationale before the optional final scorecard.

Verification: ESLint and production build pass. Browser visual and interactive checks remain unverified: browser host unavailable; native computer-use permission not granted.

## Before the tank introduction

Added `/welcome` with an adapted, attributed Double Diamond diagram, expandable judge introductions, and URL-based mentor/TV presentation toggle. Home start and example actions route through the introduction, preserving condition/demo parameters. Full-flow navigation now follows the four diamond stages; scoring-only navigation stays separate. Production build and lint verified; browser visual/interactivity QA remains unavailable in this session.

## Consolidated journey

Implemented one landing page, Discover → Define → combined Develop review/selection → combined Deliver verdict/choice → finished product brief. Existing welcome URLs preserve query parameters through a redirect. Existing session schema and research events retained; extra review events now accompany actual confirmations. Research navigation and data exports live in the operator area. Added printable, escaped HTML product brief; Claude/helper-skill workflows remain optional disclosures. Updated README.

Verification: 8 journey/export regression tests pass; ESLint and production build pass. Browser visual/interaction verification remains unavailable.

## Minimalist welcome and usability pass

Restored the earlier split pitch-room welcome with compact Meet the Sharks / How it works sections. Actual cartoon shark avatars orbit upright. Added sticky plain-language stages, working status, stage scroll reset, and persistent one-step undo with guarded stage rollback. Autosave failures now surface recovery guidance. Nielsen review and remaining gaps: docs/usability-review.md.

## Builder kickoff skill

Primary finish download now previews a substantive skill ZIP rather than HTML. Includes SKILL.md plus kickoff context, six work packages, proposed Shark-specific validation tests and the full score record. Markdown/copy exports bundle all references. Descriptions use quoted YAML; preview uses a native modal dialog. Tests cover session-specific context, override decisions, frontmatter and ZIP file membership.
