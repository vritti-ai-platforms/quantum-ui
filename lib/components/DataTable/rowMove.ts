import { MoveTypeValues, type RowMove } from './types';

// Where the dropped row lands, as the row ids around it: below the row it was dropped on when it moved down, above it
// when it moved up — the ids of the rows the user saw, which the server finds in the whole list
export function moveFromDrop(ids: readonly string[], activeId: string, overId: string): RowMove | null {
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return null;
  return { id: activeId, anchorId: overId, type: to > from ? MoveTypeValues.AFTER : MoveTypeValues.BEFORE };
}
