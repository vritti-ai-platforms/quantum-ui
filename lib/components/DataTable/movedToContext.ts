import type { FilterCondition } from '../../types/conditions';

// The saved panel conditions whose control now sits in the context bar: left in the panel they would keep narrowing the
// rows with nothing on screen to show or clear them
export function movedToContext(
  panel: FilterCondition[],
  contextNames: ReadonlySet<string>,
  panelNames: ReadonlySet<string>,
): FilterCondition[] {
  return panel.filter(({ field }) => contextNames.has(field) && !panelNames.has(field));
}
