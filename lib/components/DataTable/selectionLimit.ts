import type { RowSelectionState } from '@tanstack/react-table';

// The most rows a table lets be selected at once, matching the bulk APIs' 500-item cap
export const DEFAULT_SELECTION_LIMIT = 500;

// The ticks after a change, keeping every row ticked before and only as many newly ticked ones, in page order, as still
// fit the limit — so ticking a whole page never takes the selection past it
export function withinSelectionLimit(
  previous: RowSelectionState,
  next: RowSelectionState,
  limit: number,
): RowSelectionState {
  const ticked = Object.keys(next).filter((id) => next[id]);
  if (ticked.length <= limit) return next;
  const kept = ticked.filter((id) => previous[id]);
  const added = ticked.filter((id) => !previous[id]).slice(0, Math.max(0, limit - kept.length));
  return Object.fromEntries([...kept, ...added].map((id) => [id, true]));
}
