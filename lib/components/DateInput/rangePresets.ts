import {
  addDays,
  addMonths,
  addQuarters,
  addWeeks,
  addYears,
  type Day,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  format,
  parse,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from 'date-fns';
import type { FilterCondition } from '../../types/conditions';
import { dateFnsLocaleFor, getLocale } from '../../utils/locale';
import { isoTodayDate, workspaceTimeZone } from '../../utils/timezone';
import { timelinePresetMonths, windowAround, windowRange } from '../Timeline/geometry';
import { safeLocaleCode } from './dateParts';

// Ranges that end on a day
export const CLOSED_RANGE_PRESETS = [
  'today',
  'yesterday',
  'thisWeek',
  'lastWeek',
  'thisMonth',
  'lastMonth',
  'thisQuarter',
  'lastQuarter',
  'thisYear',
  'lastYear',
  'last7Days',
  'last30Days',
  'last90Days',
  'yearToDate',
  'next30Days',
  'next90Days',
  'next6Months',
  'next12Months',
  'restOfMonth',
  'restOfYear',
  'nextMonth',
  'nextQuarter',
  'nextYear',
] as const;

export type ClosedRangePresetKey = (typeof CLOSED_RANGE_PRESETS)[number];
// fromToday starts today and has no end
export type RangePresetKey = ClosedRangePresetKey | 'fromToday';

// Periods to look back over: a report's period, a filter on what already happened
export const PAST_RANGE_PRESETS: ClosedRangePresetKey[] = [
  'today',
  'yesterday',
  'thisWeek',
  'lastWeek',
  'thisMonth',
  'lastMonth',
  'thisQuarter',
  'lastQuarter',
  'thisYear',
  'lastYear',
  'last7Days',
  'last30Days',
  'last90Days',
  'yearToDate',
];

// Ranges starting today or ahead of it, as a validity does
export const FUTURE_RANGE_PRESETS: RangePresetKey[] = [
  'fromToday',
  'next30Days',
  'next90Days',
  'next6Months',
  'next12Months',
  'restOfMonth',
  'restOfYear',
  'nextMonth',
  'nextQuarter',
  'nextYear',
];

// The future ranges that end on a day, for a filter (a filter range always has both ends)
export const FUTURE_CLOSED_RANGE_PRESETS: ClosedRangePresetKey[] = FUTURE_RANGE_PRESETS.filter(isClosedRangePresetKey);

type ClosedRange = { from: Date; to: Date };

// Each closed preset's days, inclusive, from today and the week's first day
const CLOSED_RESOLVERS: Record<ClosedRangePresetKey, (today: Date, weekStartsOn: Day) => ClosedRange> = {
  today: (today) => ({ from: today, to: today }),
  yesterday: (today) => ({ from: addDays(today, -1), to: addDays(today, -1) }),
  thisWeek: (today, weekStartsOn) => ({
    from: startOfWeek(today, { weekStartsOn }),
    to: startOfDayOf(endOfWeek(today, { weekStartsOn })),
  }),
  lastWeek: (today, weekStartsOn) => ({
    from: startOfWeek(addWeeks(today, -1), { weekStartsOn }),
    to: startOfDayOf(endOfWeek(addWeeks(today, -1), { weekStartsOn })),
  }),
  thisMonth: (today) => ({ from: startOfMonth(today), to: startOfDayOf(endOfMonth(today)) }),
  lastMonth: (today) => ({
    from: startOfMonth(addMonths(today, -1)),
    to: startOfDayOf(endOfMonth(addMonths(today, -1))),
  }),
  thisQuarter: (today) => ({ from: startOfQuarter(today), to: startOfDayOf(endOfQuarter(today)) }),
  lastQuarter: (today) => ({
    from: startOfQuarter(addQuarters(today, -1)),
    to: startOfDayOf(endOfQuarter(addQuarters(today, -1))),
  }),
  thisYear: (today) => ({ from: startOfYear(today), to: startOfDayOf(endOfYear(today)) }),
  lastYear: (today) => ({
    from: startOfYear(addYears(today, -1)),
    to: startOfDayOf(endOfYear(addYears(today, -1))),
  }),
  last7Days: (today) => ({ from: addDays(today, -6), to: today }),
  last30Days: (today) => ({ from: addDays(today, -29), to: today }),
  last90Days: (today) => ({ from: addDays(today, -89), to: today }),
  yearToDate: (today) => ({ from: startOfYear(today), to: today }),
  next30Days: (today) => ({ from: today, to: addDays(today, 29) }),
  next90Days: (today) => ({ from: today, to: addDays(today, 89) }),
  next6Months: (today) => ({ from: today, to: addDays(addMonths(today, 6), -1) }),
  next12Months: (today) => ({ from: today, to: addDays(addMonths(today, 12), -1) }),
  restOfMonth: (today) => ({ from: today, to: startOfDayOf(endOfMonth(today)) }),
  restOfYear: (today) => ({ from: today, to: startOfDayOf(endOfYear(today)) }),
  nextMonth: (today) => ({
    from: startOfMonth(addMonths(today, 1)),
    to: startOfDayOf(endOfMonth(addMonths(today, 1))),
  }),
  nextQuarter: (today) => ({
    from: startOfQuarter(addQuarters(today, 1)),
    to: startOfDayOf(endOfQuarter(addQuarters(today, 1))),
  }),
  nextYear: (today) => ({
    from: startOfYear(addYears(today, 1)),
    to: startOfDayOf(endOfYear(addYears(today, 1))),
  }),
};

// The period presets the browser can name in the locale's language: this / last / next day, week, month, quarter, year
const RELATIVE_LABELS: Partial<Record<RangePresetKey, [number, Intl.RelativeTimeFormatUnit]>> = {
  today: [0, 'day'],
  yesterday: [-1, 'day'],
  thisWeek: [0, 'week'],
  lastWeek: [-1, 'week'],
  thisMonth: [0, 'month'],
  lastMonth: [-1, 'month'],
  thisQuarter: [0, 'quarter'],
  lastQuarter: [-1, 'quarter'],
  thisYear: [0, 'year'],
  lastYear: [-1, 'year'],
  nextMonth: [1, 'month'],
  nextQuarter: [1, 'quarter'],
  nextYear: [1, 'year'],
};

// The rest, which the browser has no wording for
const ENGLISH_LABELS: Record<RangePresetKey, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  thisWeek: 'This week',
  lastWeek: 'Last week',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  thisQuarter: 'This quarter',
  lastQuarter: 'Last quarter',
  thisYear: 'This year',
  lastYear: 'Last year',
  last7Days: 'Last 7 days',
  last30Days: 'Last 30 days',
  last90Days: 'Last 90 days',
  yearToDate: 'Year to date',
  fromToday: 'From today',
  next30Days: 'Next 30 days',
  next90Days: 'Next 90 days',
  next6Months: 'Next 6 months',
  next12Months: 'Next 12 months',
  restOfMonth: 'Rest of this month',
  restOfYear: 'Rest of this year',
  nextMonth: 'Next month',
  nextQuarter: 'Next quarter',
  nextYear: 'Next year',
};

function startOfDayOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isClosedRangePresetKey(value: unknown): value is ClosedRangePresetKey {
  return CLOSED_RANGE_PRESETS.some((key) => key === value);
}

export function isRangePresetKey(value: unknown): value is RangePresetKey {
  return value === 'fromToday' || isClosedRangePresetKey(value);
}

// Today in the workspace's time zone — the business's day, the same for everyone in the workspace — as a local midnight
export function workspaceToday(): Date {
  return parse(isoTodayDate(workspaceTimeZone()), 'yyyy-MM-dd', new Date());
}

// The days a preset stands for, from today and the locale's first day of the week; fromToday has no end
export function resolveRangePreset(key: ClosedRangePresetKey, today: Date, weekStartsOn: Day): ClosedRange;
export function resolveRangePreset(key: RangePresetKey, today: Date, weekStartsOn: Day): { from: Date; to?: Date };
export function resolveRangePreset(key: RangePresetKey, today: Date, weekStartsOn: Day): { from: Date; to?: Date } {
  const day = startOfDayOf(today);
  return key === 'fromToday' ? { from: day } : CLOSED_RESOLVERS[key](day, weekStartsOn);
}

// The app locale's first day of the week (Sunday en-US, Monday de, Saturday ar), known at once
export function appWeekStartsOn(): Day {
  return dateFnsLocaleFor(getLocale() ?? 'en-US')?.options?.weekStartsOn ?? 0;
}

// A single day a date filter saves by name: yesterday, today or tomorrow
const DAY_PRESET_OFFSETS = new Map<string, number>([
  ['yesterday', -1],
  ['today', 0],
  ['tomorrow', 1],
]);

const ISO = 'yyyy-MM-dd';

// A condition saved with a preset, moved on to the days the preset stands for today: a `between` range ("this month",
// a timeline window around today) or an `equals` day ("today"); the same condition when it already is, or has no preset
export function rolledCondition(condition: FilterCondition, today: Date, weekStartsOn: Day): FilterCondition {
  const { preset, operator } = condition;
  let value: FilterCondition['value'] | undefined;
  const timelineMonths = timelinePresetMonths(preset);
  if (operator === 'between' && isClosedRangePresetKey(preset)) {
    const { from, to } = resolveRangePreset(preset, today, weekStartsOn);
    value = [format(from, ISO), format(to, ISO)];
  } else if (operator === 'between' && timelineMonths !== null) {
    // a timeline window kept around today: its months from the month before today
    const { start, end } = windowRange(windowAround(format(today, ISO), timelineMonths));
    value = [start, end];
  } else if (operator === 'equals' && preset !== undefined) {
    const offset = DAY_PRESET_OFFSETS.get(preset);
    if (offset !== undefined) value = format(addDays(today, offset), ISO);
  }
  if (value === undefined || JSON.stringify(value) === JSON.stringify(condition.value)) return condition;
  return { ...condition, value };
}

// Every condition saved with a preset moved on to today, in the workspace and the app locale's week; the same list when
// none moved. A view applies it as its saved state is read, like a reset-on-open default, so it never shows rows for
// the old days
export function withRolledPresets(conditions: FilterCondition[]): FilterCondition[] {
  if (!conditions.some((condition) => condition.preset !== undefined)) return conditions;
  const today = workspaceToday();
  const weekStartsOn = appWeekStartsOn();
  const rolled = conditions.map((condition) => rolledCondition(condition, today, weekStartsOn));
  return rolled.every((condition, index) => condition === conditions[index]) ? conditions : rolled;
}

// Whether every preset in the conditions already stands for today
export function holdsRolledPresets(conditions: FilterCondition[]): boolean {
  return withRolledPresets(conditions) === conditions;
}

// A preset's name in the locale's language where the browser has the wording (diese Woche, الشهر الماضي), else English
export function rangePresetLabel(key: RangePresetKey, localeCode: string): string {
  const relative = RELATIVE_LABELS[key];
  if (!relative) return ENGLISH_LABELS[key];
  const code = safeLocaleCode(localeCode);
  const text = new Intl.RelativeTimeFormat(code, { numeric: 'auto' }).format(relative[0], relative[1]);
  return text.charAt(0).toLocaleUpperCase(code) + text.slice(1);
}
