# Laptop and phone layout preference — 12 December 2026

A small selector in every journey stage offers **Auto**, **Laptop** and **Phone**. Auto is the default. The preference is saved in browser storage and does not change the session's ideas, scores or progress.

- Laptop uses a centred workspace up to 1280px wide. The prototype picker sits above the viewer and review, giving the viewer more room than the old three-column layout.
- Phone uses a centred workspace up to 520px wide, a six-stage menu, grouped ideas, single-column cards and review panels, larger form text and full-width next-step actions. Idea detail panels align to that workspace.
- Auto follows available space; large screens retain the three-column prototype layout. A narrow physical screen always stacks safely, even with Laptop selected.
- Print output ignores the workspace width preference.

Responsive rules use the workspace's width through CSS container queries, so choosing Phone on a laptop changes the actual layout, not just the outer page width.

Verification: lint, TypeScript and production build passed. The compiled CSS includes the preference and container rules. Browser preview and screenshot checks remain blocked: the browser host is unavailable and native-app discovery times out. No desktop or phone visual pass is claimed.
