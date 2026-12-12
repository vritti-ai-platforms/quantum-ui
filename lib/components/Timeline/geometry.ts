import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  formatISO,
  parseISO,
  startOfMonth,
} from 'date-fns';

// A period that holds from one day to another, both included; null is an open start or end. Dates are ISO days.
export interface TimelinePeriod {
  from: string | null;
  to: string | null;
}

// The months a timeline shows: from the first day of `start`'s month, `months` months long
export interface TimelineWindow {
  start: string;
  months: number;
}

// Where a period sits in the window, as percentages of its width measured from the inline start
export interface TimelinePlacement {
  offset: number;
  width: number;
  // runs on with no date before / after the window ("since always", "no end")
  openStart: boolean;
  openEnd: boolean;
  // has a date, beyond the window's edge
  clippedStart: boolean;
  clippedEnd: boolean;
}

export interface TimelineTick {
  date: string;
  offset: number;
  label: string;
  // the first month of a year (or the window's first month), labelled with its year
  withYear: boolean;
}

const toIso = (date: Date) => formatISO(date, { representation: 'date' });

// The window's first and last days
export function windowRange(window: TimelineWindow): { start: string; end: string } {
  const start = startOfMonth(parseISO(window.start));
  return { start: toIso(start), end: toIso(addDays(addMonths(start, window.months), -1)) };
}

// How far a day is into the window, as a percentage (a day's start; the day after the last day is 100)
function offsetOf(date: string, window: TimelineWindow): number {
  const { start, end } = windowRange(window);
  const total = differenceInCalendarDays(parseISO(end), parseISO(start)) + 1;
  const days = differenceInCalendarDays(parseISO(date), parseISO(start));
  return (Math.min(Math.max(days, 0), total) / total) * 100;
}

// Where a day sits in the window, null when it is outside
export function dayOffset(date: string, window: TimelineWindow): number | null {
  const { start, end } = windowRange(window);
  return date < start || date > end ? null : offsetOf(date, window);
}

// Where a period sits in the window, null when none of it is inside
export function placePeriod(period: TimelinePeriod, window: TimelineWindow): TimelinePlacement | null {
  const { start, end } = windowRange(window);
  if ((period.to != null && period.to < start) || (period.from != null && period.from > end)) return null;
  const from = period.from == null || period.from < start ? start : period.from;
  const dayAfter =
    period.to == null || period.to > end ? toIso(addDays(parseISO(end), 1)) : toIso(addDays(parseISO(period.to), 1));
  const offset = offsetOf(from, window);
  return {
    offset,
    width: offsetOf(dayAfter, window) - offset,
    openStart: period.from == null,
    openEnd: period.to == null,
    clippedStart: period.from != null && period.from < start,
    clippedEnd: period.to != null && period.to > end,
  };
}

// The narrowest a month label gets before labels skip months, in px ("Sept 2027" in the axis' type)
const MIN_LABEL_WIDTH = 64;

// How many months each axis label spans at a width: every month when they fit, else every 2nd, 3rd, 6th or 12th
export function labelStep(widthPx: number, months: number): number {
  const perMonth = widthPx / Math.max(months, 1);
  return [1, 2, 3, 6, 12].find((step) => perMonth * step >= MIN_LABEL_WIDTH) ?? 12;
}

// The month marks along the axis — every `step` months (every month, or every quarter in a window longer than a year,
// when no step is given) — named in the locale
export function monthTicks(
  window: TimelineWindow,
  localeCode: string,
  step = window.months > 12 ? 3 : 1,
): TimelineTick[] {
  const month = new Intl.DateTimeFormat(localeCode, { month: 'short' });
  const monthYear = new Intl.DateTimeFormat(localeCode, { month: 'short', year: 'numeric' });
  const first = startOfMonth(parseISO(window.start));
  const ticks: TimelineTick[] = [];
  for (let index = 0; index < window.months; index += step) {
    const date = addMonths(first, index);
    const withYear = index === 0 || date.getMonth() === 0;
    ticks.push({
      date: toIso(date),
      offset: offsetOf(toIso(date), window),
      label: (withYear ? monthYear : month).format(date),
      withYear,
    });
  }
  return ticks;
}

// The periods with nothing set between the given ones, as far as they reach into the window; each keeps its real
// bounds (null when it runs on with no date), so a click can add exactly that gap
export function gapsBetween(periods: readonly TimelinePeriod[], window: TimelineWindow): TimelinePeriod[] {
  const sorted = [...periods].sort((a, b) =>
    (a.from ?? '') < (b.from ?? '') ? -1 : (a.from ?? '') > (b.from ?? '') ? 1 : 0,
  );
  const gaps: TimelinePeriod[] = [];
  let cursor: string | null = null;
  let started = false;
  for (const period of sorted) {
    if (!started) {
      if (period.from != null) gaps.push({ from: null, to: toIso(addDays(parseISO(period.from), -1)) });
    } else if (cursor != null && period.from != null && period.from > cursor) {
      gaps.push({ from: cursor, to: toIso(addDays(parseISO(period.from), -1)) });
    }
    started = true;
    if (period.to == null) return gaps.filter((gap) => placePeriod(gap, window) != null);
    const after = toIso(addDays(parseISO(period.to), 1));
    if (cursor == null || after > cursor) cursor = after;
  }
  gaps.push({ from: started ? cursor : null, to: null });
  return gaps.filter((gap) => placePeriod(gap, window) != null);
}

// The window a step earlier or later: a third of its length, at least a month
export function shiftWindow(window: TimelineWindow, direction: -1 | 1): TimelineWindow {
  const step = Math.max(1, Math.round(window.months / 3));
  return { ...window, start: toIso(addMonths(startOfMonth(parseISO(window.start)), direction * step)) };
}

// The window that shows `today` near its start: from the month before
export function windowAround(today: string, months: number): TimelineWindow {
  return { start: toIso(addMonths(startOfMonth(parseISO(today)), -1)), months };
}

// The window a table's context keeps as a `between` range of days (windowRange's start and end): whole months from the month of its first day to the month of its last; null for
// anything else
export function windowFromRange(value: unknown): TimelineWindow | null {
  if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== 'string' || typeof value[1] !== 'string') {
    return null;
  }
  const [from, to] = [parseISO(value[0]), parseISO(value[1])];
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return null;
  const months = differenceInCalendarMonths(to, from) + 1;
  return { start: toIso(startOfMonth(from)), months };
}

// A window kept "around today" saves this preset with its length, so it moves on with the days: "timeline-12m"
export function timelinePreset(months: number): string {
  return `timeline-${months}m`;
}

// The length a timeline preset names, null for any other preset
export function timelinePresetMonths(preset: string | undefined): number | null {
  const match = preset ? /^timeline-(\d+)m$/.exec(preset) : null;
  return match ? Number(match[1]) : null;
}

// The first of the candidate labels (longest first) that fits the room, null when none does — a bar or a month too
// narrow for any of them shows no text rather than an ellipsis
export function fitLabel(
  candidates: readonly (string | null | undefined)[],
  roomPx: number,
  measure: (text: string) => number,
): string | null {
  for (const candidate of candidates) {
    if (candidate && measure(candidate) <= roomPx) return candidate;
  }
  return null;
}
