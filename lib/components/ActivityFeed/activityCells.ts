import type React from 'react';
import { pluralize } from '../../utils/pluralize';
import type { ActivityCalendarCell, ActivityCalendarLevel } from './activityCalendar';
import type { ActivityFormatter } from './activityFormat';

export const LEVEL_CLASSES: Record<ActivityCalendarLevel, string> = {
  0: 'bg-muted',
  1: 'bg-primary/25',
  2: 'bg-primary/45',
  3: 'bg-primary/70',
  4: 'bg-primary',
};

const HOUR_MS = 3_600_000;

export interface CellFocusSteps {
  horizontal: number;
  vertical: number;
}

// Returns what a cell reads as: its hour or day and how many activities it holds
export function cellLabel(cell: ActivityCalendarCell, isHourly: boolean, formatIn: ActivityFormatter): string {
  const when = isHourly
    ? `${formatIn(cell.start, 'd MMM yyyy, h a')} – ${formatIn(cell.start.getTime() + HOUR_MS, 'h a')}`
    : formatIn(cell.start, 'EEE, d MMM yyyy');
  if (cell.outside) return `${when} · before or after this history`;
  if (cell.count === 0) return `${when} · no activity`;
  return `${when} · ${pluralize('activity', cell.count, true)}`;
}

// Returns whether a cell can be clicked: it holds activity within the history
export function isCellActive(cell: ActivityCalendarCell): boolean {
  return cell.count > 0 && !cell.outside;
}

// Returns the cell to hold the tab stop: the first one on screen, else the last one with activity
export function focusIndexOf(cells: ActivityCalendarCell[], seen: ReadonlySet<string>): number {
  const firstSeen = cells.findIndex((cell) => seen.has(cell.period));
  if (firstSeen >= 0) return firstSeen;
  let lastActive = 0;
  cells.forEach((cell, index) => {
    if (isCellActive(cell)) lastActive = index;
  });
  return lastActive;
}

// Moves focus among a group's cells with the arrow keys, keeping one tab stop on the focused cell
export function moveFocusAmongCells(event: React.KeyboardEvent<HTMLElement>, steps: CellFocusSteps): void {
  const stepByKey: Record<string, number> = {
    ArrowLeft: -steps.horizontal,
    ArrowRight: steps.horizontal,
    ArrowUp: -steps.vertical,
    ArrowDown: steps.vertical,
  };
  const step = stepByKey[event.key];
  if (step === undefined || step === 0) return;
  const current = event.target as HTMLElement;
  const next = event.currentTarget.querySelector<HTMLElement>(`[data-index="${Number(current.dataset.index) + step}"]`);
  if (next === null) return;
  event.preventDefault();
  current.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}
