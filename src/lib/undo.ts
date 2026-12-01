import type { Session } from './schemas';
const KEYS = ['answers','answers_confirmed','demo_case_loaded','problem','ideas','ideas_reviewed','selected','gate2_confirmed','panel','panel_reviewed','gate3','sweep','export'] as const;
export type UndoState = Pick<Session, typeof KEYS[number]>;
export function checkpoint(s: Session, label: string) {
  const state = Object.fromEntries(KEYS.map(k => [k, structuredClone(s[k])])) as UndoState;
  s.undo = { label, state };
}
export function undoLast(s: Session) {
  if (s.pending) throw new Error('Wait for the current review to finish before undoing.');
  if (!s.undo) throw new Error('There is no saved action to undo.');
  Object.assign(s, Object.fromEntries(KEYS.map(k => [k, structuredClone(s.undo!.state[k])])));
  delete s.undo;
}
