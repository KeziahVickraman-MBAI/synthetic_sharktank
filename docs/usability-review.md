# Usability review — 2 December 2026

Framework: [Jakob Nielsen’s ten usability heuristics, Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/).

Scope: code inspection, supplied screenshots and regression tests. This is a single-reviewer heuristic assessment, not an observed usability study. Browser visual and interaction verification was unavailable. Severity below describes the issue before this pass (high = impedes a core task, medium = friction, low = minor inconsistency).

1. **Visibility of system status — high.** Long screens could hide stage context. Added a sticky stage strip, explicit step count, completed-stage checks and a distinct finished state. In-flight mutations and generation show working status; no invented percentage or unverified “saved” claim. Remaining: background operator polling failures still need stronger connection/retry feedback.

2. **Match between system and the real world — medium.** Framework terminology was carrying navigation. Primary labels now say Your store, Your brief, Your pitches and Your decision; Double Diamond terminology is secondary. The finance shark visibly carries a dollar coin. Remaining: desirability/viability/feasibility headings in detailed comparisons may still need a plain-language gloss.

3. **User control and freedom — high.** Added persistent one-step Undo for saved confirmations, pitch selection, edits, removal/restoration and replacement. It survives refresh and preserves audit/producer history. Cross-stage undo explains that later generated results will be cleared and provides a cancel choice. Undo waits for active requests to finish. Limitations: one checkpoint, no redo, no cancellation of an AI request, and native text undo handles unsaved typing. Older sessions have no checkpoint until their next supported action.

4. **Consistency and standards — medium.** Reused the established buttons, category colours, shark identities and stage labels. Mentor/TV remains a presentation-only preview. Disclosure controls remain native keyboard-operable elements. Check mobile spacing and focus in a browser before calling this verified.

5. **Error prevention — high.** Undo is disabled during pending/in-flight work, and destructive stage rollback requires confirmation. Existing required-field and minimum-selection checks remain. Regressions cover clearing later optional build data after a persisted rollback. Remaining: cross-device concurrent changes are not protected by atomic revisions in the existing storage architecture.

6. **Recognition rather than recall — medium.** The current step, last undoable action and relevant help are visible without remembering gate numbers. The welcome shows one of Meet the Sharks or How it works instead of stacking both. Detailed pitch information stays available under its existing disclosure.

7. **Flexibility and efficiency — medium.** Start and example actions are immediately available on the welcome. Users can skip the intro, expand details when necessary, and use native text-editing shortcuts. Reduced-motion users see static avatars and avoid the theatrical delay.

8. **Aesthetic and minimalist design — high.** Restored the earlier split pitch-room hero. Replaced the long welcome with compact mutually exclusive sections. Removed the repeated judge lineup below the swirling animation: the actual three cartoon avatars now orbit the pitch. Responsive layouts still permit natural vertical scrolling on small screens; content is not clipped to force a one-screen layout.

9. **Help users recognize, diagnose and recover from errors — medium.** Previously silent questionnaire/brief autosave failures now explain how to retry. Undo failures retain current work and offer a retry message. Existing generation retry controls remain. Remaining: some backend errors elsewhere still expose technical language; this is not a complete error-copy audit.

10. **Help and documentation — medium.** Added concise step help near the persistent controls and kept the Double Diamond explanation on demand, with source attribution. The review should next be followed by participant tasks: create a pitch, replace then undo it, go back after confirmation, select a different final product, and download the brief.

## Verification

Regression tests cover journey transitions, printable export, undo preservation of history, blocking undo during pending generation, and rollback after JSON persistence. Production build and lint are required checks. No claim of heuristic “compliance” or successful participant testing is made.
