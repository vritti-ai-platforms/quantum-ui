import { TZDate } from '@date-fns/tz';
import { addDays, addHours, format, startOfDay } from 'date-fns';

export const ACTIVITY_FEED_CALENDAR_VIEWS = ['NONE', 'HOURS', 'DAYS', 'YEAR'] as const;
export type ActivityFeedCalendarView = (typeof ACTIVITY_FEED_CALENDAR_VIEWS)[number];
export const ActivityFeedCalendarViewValues = {
  NONE: 'NONE',
  HOURS: 'HOURS',
  DAYS: 'DAYS',
  YEAR: 'YEAR',
} as const satisfies Record<ActivityFeedCalendarView, ActivityFeedCalendarView>;

export const ACTIVITY_PERIOD_UNITS = ['hour', 'day'] as const;
export type ActivityPeriodUnit = (typeof ACTIVITY_PERIOD_UNITS)[number];
export const ActivityPeriodUnitValues = {
  HOUR: 'hour',
  DAY: 'day',
} as const satisfies Record<string, ActivityPeriodUnit>;

export interface ActivityFeedCalendarSlot {
  period: string;
  count: number;
}

export interface ActivityFeedCalendarSpan {
  first: string;
  last: string;
  slots: ActivityFeedCalendarSlot[];
}

export type ActivityFeedStripCalendar = ActivityFeedCalendarSpan & {
  view: typeof ActivityFeedCalendarViewValues.HOURS | typeof ActivityFeedCalendarViewValues.DAYS;
};

export type ActivityFeedYearCalendar = ActivityFeedCalendarSpan & {
  view: typeof ActivityFeedCalendarViewValues.YEAR;
  year: number;
};

export type ActivityFeedDrawnCalendar = ActivityFeedStripCalendar | ActivityFeedYearCalendar;

export type ActivityFeedCalendar = { view: typeof ActivityFeedCalendarViewValues.NONE } | ActivityFeedDrawnCalendar;

export type ActivityCalendarLevel = 0 | 1 | 2 | 3 | 4;

export interface ActivityCalendarCell {
  period: string;
  start: Date;
  count: number;
  level: ActivityCalendarLevel;
  outside: boolean;
}

export interface ActivityYearCell extends ActivityCalendarCell {
  week: number;
  weekday: number;
}

const DAY_PERIOD_FORMAT = 'yyyy-MM-dd';
const HOUR_PERIOD_FORMAT = "yyyy-MM-dd'T'HH";
const HIGHEST_LEVEL = 4;

// Reads an instant on the time zone's clock, so date-fns reads and steps its parts there
function onClockOf(instant: string | number | Date, timeZone: string): TZDate {
  return new TZDate(new Date(instant).getTime(), timeZone);
}

// Returns the period format of a unit
function periodFormatOf(unit: ActivityPeriodUnit): string {
  return unit === ActivityPeriodUnitValues.HOUR ? HOUR_PERIOD_FORMAT : DAY_PERIOD_FORMAT;
}

// Returns whether a calendar is drawn as a strip of hours or days rather than a year
export function isStripCalendar(calendar: ActivityFeedDrawnCalendar): calendar is ActivityFeedStripCalendar {
  return calendar.view !== ActivityFeedCalendarViewValues.YEAR;
}

// Returns the unit a calendar counts in: hours for an hour strip, days otherwise
export function activityUnitOf(view: ActivityFeedCalendarView): ActivityPeriodUnit {
  return view === ActivityFeedCalendarViewValues.HOURS ? ActivityPeriodUnitValues.HOUR : ActivityPeriodUnitValues.DAY;
}

// Returns the hour or day an instant falls in, as the time zone's clock reads it
export function activityPeriodOf(instant: string | number | Date, unit: ActivityPeriodUnit, timeZone: string): string {
  return format(onClockOf(instant, timeZone), periodFormatOf(unit));
}

// Returns when a period ('2026-12-18' or '2026-12-18T14') starts in the time zone
export function activityPeriodStart(period: string, timeZone: string): Date {
  const [day, hour] = period.split('T');
  const [year, month, date] = day.split('-').map(Number);
  const startHour = hour === undefined ? 0 : Number(hour);
  return new TZDate(year, month - 1, date, startHour, 0, 0, timeZone);
}

// Returns the start of the period after this one, the instant a jump loads the activities before
export function activityPeriodEnd(period: string, timeZone: string): string {
  const start = activityPeriodStart(period, timeZone);
  const isHour = period.includes('T');
  const next = isHour ? addHours(start, 1) : addDays(start, 1);
  return new Date(next.getTime()).toISOString();
}

// Returns a cell's shade in four steps up to the busiest cell shown, so a quiet feed still shows its differences
export function activityLevelOf(count: number, busiest: number): ActivityCalendarLevel {
  if (count <= 0 || busiest <= 0) return 0;
  const level = Math.ceil((count / busiest) * HIGHEST_LEVEL);
  return Math.min(HIGHEST_LEVEL, Math.max(1, level)) as ActivityCalendarLevel;
}

// Returns the activities a period holds, zero for a period the calendar didn't list
function countOf(counts: Map<string, number>, period: string): number {
  const count = counts.get(period);
  return count === undefined ? 0 : count;
}

// Returns the most activities any listed period holds
function busiestOf(slots: ActivityFeedCalendarSlot[]): number {
  return slots.reduce((busiest, slot) => Math.max(busiest, slot.count), 0);
}

// Returns the starts of every hour or day from the first activity's day to the last's
function periodStarts(calendar: ActivityFeedStripCalendar, timeZone: string): Date[] {
  const firstDay = startOfDay(onClockOf(calendar.first, timeZone));
  const lastDay = startOfDay(onClockOf(calendar.last, timeZone));
  const starts: Date[] = [];
  if (calendar.view === ActivityFeedCalendarViewValues.HOURS) {
    const end = addDays(lastDay, 1);
    for (let start: Date = firstDay; start < end; start = addHours(start, 1)) starts.push(start);
  } else {
    for (let start: Date = firstDay; start <= lastDay; start = addDays(start, 1)) starts.push(start);
  }
  return starts;
}

// Returns the cells of an hour or day strip, empty hours and days included
export function activityStripCells(calendar: ActivityFeedStripCalendar, timeZone: string): ActivityCalendarCell[] {
  const counts = new Map(calendar.slots.map((slot) => [slot.period, slot.count]));
  const busiest = busiestOf(calendar.slots);
  const unit = activityUnitOf(calendar.view);
  return periodStarts(calendar, timeZone).map((start) => {
    const period = format(start, periodFormatOf(unit));
    const count = countOf(counts, period);
    return { period, start, count, level: activityLevelOf(count, busiest), outside: false };
  });
}

// Returns the days of a year calendar, each in its week's column and weekday's row (weeks start on Sunday)
export function activityYearCells(calendar: ActivityFeedYearCalendar, timeZone: string): ActivityYearCell[] {
  const counts = new Map(calendar.slots.map((slot) => [slot.period, slot.count]));
  const busiest = busiestOf(calendar.slots);
  const firstDay = activityPeriodOf(calendar.first, ActivityPeriodUnitValues.DAY, timeZone);
  const lastDay = activityPeriodOf(calendar.last, ActivityPeriodUnitValues.DAY, timeZone);
  const newYearsDay = new TZDate(calendar.year, 0, 1, timeZone);
  const weekdayOfNewYear = newYearsDay.getDay();
  const cells: ActivityYearCell[] = [];
  let dayOfYear = 0;
  for (let day: Date = newYearsDay; day.getFullYear() === calendar.year; day = addDays(day, 1)) {
    const period = format(day, DAY_PERIOD_FORMAT);
    const count = countOf(counts, period);
    cells.push({
      period,
      start: day,
      count,
      level: activityLevelOf(count, busiest),
      outside: period < firstDay || period > lastDay,
      week: Math.floor((dayOfYear + weekdayOfNewYear) / 7),
      weekday: day.getDay(),
    });
    dayOfYear += 1;
  }
  return cells;
}

// Returns the activities in each day of a calendar, an hour strip's hours added up by day
export function activityDayTotals(calendar: ActivityFeedCalendar): Map<string, number> {
  const totals = new Map<string, number>();
  if (calendar.view === ActivityFeedCalendarViewValues.NONE) return totals;
  for (const slot of calendar.slots) {
    const day = slot.period.slice(0, DAY_PERIOD_FORMAT.length);
    totals.set(day, countOf(totals, day) + slot.count);
  }
  return totals;
}
