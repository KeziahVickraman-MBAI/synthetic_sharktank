// The industry filter on the Ideas map. Presentation state only: it decides which industries the
// map draws, and never changes the session (industries, ideas, the shortlist) or anything sent to
// the server. It stores the HIDDEN industry ids, so an industry added later starts visible.

/** Where a browser keeps the hidden industries for a session (localStorage). */
export const hiddenKey = (sessionId: string) => `tank:${sessionId}:hidden-industries`;
/** Where a browser keeps the idea open in the side panel for a session (sessionStorage). */
export const selectedKey = (sessionId: string) => `tank:${sessionId}:selected-idea`;

/** The stored value as a list of ids. Anything unreadable is an empty list (everything shown). */
export function parseHidden(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Hidden ids that still name a current industry, once each, in the industries' order. */
export function normaliseHidden(hidden: readonly string[], industryIds: readonly string[]): string[] {
  const set = new Set(hidden);
  return industryIds.filter((id, k) => set.has(id) && industryIds.indexOf(id) === k);
}

/** Show a hidden industry, or hide a shown one. */
export function toggleIndustry(hidden: readonly string[], id: string, industryIds: readonly string[]): string[] {
  const now = normaliseHidden(hidden, industryIds);
  return now.includes(id) ? now.filter((x) => x !== id) : normaliseHidden([...now, id], industryIds);
}

/** Every industry shown. */
export const selectAll = (): string[] => [];

/** Every industry hidden. */
export const clearAll = (industryIds: readonly string[]): string[] => normaliseHidden(industryIds, industryIds);

/** The industries the map draws, in their board order. */
export function visibleIndustries<T extends { id: string }>(industries: readonly T[], hidden: readonly string[]): T[] {
  const set = new Set(hidden);
  return industries.filter((x) => !set.has(x.id));
}

/** "Showing 3 of 5 industries". */
export function countLabel(shown: number, total: number): string {
  return `Showing ${shown} of ${total} ${total === 1 ? "industry" : "industries"}`;
}

/** The stored selected idea, if it still exists. */
export function validSelectedId(id: string | null | undefined, ideas: readonly { id: string }[]): string | null {
  return id && ideas.some((i) => i.id === id) ? id : null;
}

/** The value to store: null (remove the key) when nothing is hidden. */
export const serialiseHidden = (hidden: readonly string[]): string | null => (hidden.length ? JSON.stringify(hidden) : null);
