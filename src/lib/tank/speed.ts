// How hard a model thinks, for the jobs a person waits for on screen. Pure: safe on the server, in
// the browser and in tests (the Ideas board's job builders are also read by the page).
//
// QUICK: Explore's cards and wild cards, the Ideas board (ideas, obvious answers, Augment), a
// rework, the design scores and the Sharks. Claude answers at low effort, and GLM and Kimi skip
// their long thinking pass (config/tank/openModels.ts, NO_THINKING_TRIES), which on a live run is
// the difference between seconds and minutes. Only the 3D shape program, which builds in the
// background and must be geometrically right, keeps the default (medium).
export const QUICK = "low" as const;

/** How long a deal on Explore may take before it fails with a clear message (the person can deal again). */
export const DEAL_MS = 60_000;

/**
 * The Ideas board's time budget. Every idea call on the board must be back within BOARD_MS; a slot
 * written by GLM or Kimi that has not answered after HEDGE_AFTER_MS (or has already failed) is also
 * sent to Claude, and whichever answers first is used. Without this the board waited for the slowest
 * of about 17 calls, 2.5 to 3 minutes on the deployed site.
 */
export const BOARD_MS = 40_000;
export const HEDGE_AFTER_MS = 18_000;
/** On the board, a retry after a rejected answer only starts with at least this much of the budget left. */
export const BOARD_MIN_ATTEMPT_MS = 8_000;
