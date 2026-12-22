import {
  min as earliestDate,
  format,
  getDaysInMonth,
  isAfter,
  isBefore,
  isValid,
  max as latestDate,
  parse,
  startOfDay,
  startOfMonth,
} from 'date-fns';
import type { Matcher } from 'react-day-picker';

export type DateParts = { day: string; month: string; year: string };
export type DateSegment = keyof DateParts;
export type TimePeriod = 'am' | 'pm';
export type TimeParts = { hour: string; minute: string; period: TimePeriod };
export type TimeSegment = 'hour' | 'minute' | 'period';
export type TextDirection = 'ltr' | 'rtl';

export const ISO_DAY = 'yyyy-MM-dd';
const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DATE_SEGMENT_LENGTHS: Record<DateSegment, number> = { day: 2, month: 2, year: 4 };
export const TIME_DIGIT_LENGTH = 2;

const FALLBACK_LOCALE = 'en-US';
const FALLBACK_DATE_ORDER: DateSegment[] = ['day', 'month', 'year'];
const FALLBACK_DATE_PLACEHOLDERS: Record<DateSegment, string> = { day: 'DD', month: 'MM', year: 'YYYY' };
const FALLBACK_DATE_NAMES: Record<DateSegment, string> = { day: 'Day', month: 'Month', year: 'Year' };
const FALLBACK_TIME_NAMES: Record<TimeSegment, string> = { hour: 'Hour', minute: 'Minute', period: 'AM/PM' };
const BIDI_MARKS = /[\u061c\u200e\u200f]/g;
// The zero of each digit set people type dates in besides ASCII: Arabic-Indic, Persian, Devanagari, Bengali, full-width
const DIGIT_ZEROS = [0x0660, 0x06f0, 0x0966, 0x09e6, 0xff10];
const SAMPLE_DATE = new Date(2000, 10, 22, 21, 5);

export const emptyDateParts = (): DateParts => ({ day: '', month: '', year: '' });

export const toDateParts = (date?: Date): DateParts =>
  date ? { day: format(date, 'dd'), month: format(date, 'MM'), year: format(date, 'yyyy') } : emptyDateParts();

export const isEmptyDateParts = (parts: DateParts) => !parts.day && !parts.month && !parts.year;

// The ASCII digits of typed text, reading another script's digits as theirs, up to max
export function typedDigits(value: string, max: number): string {
  let digits = '';
  for (const char of value) {
    if (digits.length === max) break;
    const code = char.codePointAt(0) ?? 0;
    if (code >= 48 && code <= 57) {
      digits += char;
      continue;
    }
    const zero = DIGIT_ZEROS.find((start) => code >= start && code <= start + 9);
    if (zero !== undefined) digits += String(code - zero);
  }
  return digits;
}

// The date the parts spell, once all three are complete and real (no 31 April)
export function parseDateParts({ day, month, year }: DateParts): Date | undefined {
  if (day.length !== 2 || month.length !== 2 || year.length !== 4) return undefined;
  return parseIsoDay(`${year}-${month}-${day}`);
}

// A yyyy-MM-dd day as a local midnight, ignoring anything else and days that don't exist (no 31 April)
export function parseIsoDay(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !ISO_DAY_PATTERN.test(value)) return undefined;
  const date = parse(value, ISO_DAY, new Date());
  return isValid(date) && format(date, ISO_DAY) === value ? date : undefined;
}

// Writes a day as yyyy-MM-dd
export const toIsoDay = (date: Date) => format(date, ISO_DAY);

// The last day of the parts' month, reading the visible month for whatever is not typed yet
export function maxDayForParts(parts: DateParts, fallbackMonth: Date): number {
  const year = parts.year.length === 4 ? Number(parts.year) : fallbackMonth.getFullYear();
  const month = parts.month.length > 0 ? Number(parts.month) - 1 : fallbackMonth.getMonth();
  const safeMonth = month >= 0 && month < 12 ? month : fallbackMonth.getMonth();
  return getDaysInMonth(new Date(year, safeMonth, 1));
}

// The month a calendar should show while the parts are being typed
export function visibleMonthFromParts(parts: DateParts, fallbackMonth: Date): Date {
  const hasYear = parts.year.length === 4;
  const hasMonth = parts.month.length > 0;
  if (!hasYear && !hasMonth) return fallbackMonth;

  const year = hasYear ? Number(parts.year) : fallbackMonth.getFullYear();
  const month = hasMonth ? Number(parts.month) : fallbackMonth.getMonth() + 1;
  if (!Number.isInteger(year) || year < 1 || year > 9999) return fallbackMonth;
  if (!Number.isInteger(month) || month < 1 || month > 12) return new Date(year, fallbackMonth.getMonth(), 1);
  return new Date(year, month - 1, 1);
}

// The parts after typing into one segment, or undefined when the typing is refused: day or month 00, a day past the
// month's last, a month past 12. Changing the month caps a typed day to that month's last day
export function typeDatePart(
  parts: DateParts,
  segment: DateSegment,
  value: string,
  fallbackMonth: Date,
): DateParts | undefined {
  const typed = typedDigits(value, DATE_SEGMENT_LENGTHS[segment]);
  if (segment === 'year') return { ...parts, year: typed };
  if (typed === '00') return undefined;

  if (segment === 'day') {
    if (typed.length === 2) {
      const day = Number(typed);
      if (day < 1 || day > maxDayForParts(parts, fallbackMonth)) return undefined;
    }
    return { ...parts, day: typed };
  }

  if (typed.length === 2) {
    const month = Number(typed);
    if (month < 1 || month > 12) return undefined;
  }
  const day =
    parts.day.length === 2
      ? String(Math.min(Number(parts.day), maxDayForParts({ ...parts, month: typed }, fallbackMonth))).padStart(2, '0')
      : parts.day;
  return { ...parts, day, month: typed };
}

// Whether a day is within the bounds, either open
export const isWithinDays = (date: Date, minDay?: Date, maxDay?: Date) =>
  (!minDay || !isBefore(startOfDay(date), startOfDay(minDay))) &&
  (!maxDay || !isAfter(startOfDay(date), startOfDay(maxDay)));

// Keeps a day only while it is within the bounds
export const coerceWithinDays = (date: Date | undefined, minDay?: Date, maxDay?: Date) =>
  date && isWithinDays(date, minDay, maxDay) ? date : undefined;

// Lists the calendar matchers disabling the caller's own days and every day outside the bounds, or none at all
export function outsideDays(minDay?: Date, maxDay?: Date, own?: Matcher | Matcher[]): Matcher[] | undefined {
  const matchers = own === undefined ? [] : Array.isArray(own) ? [...own] : [own];
  if (minDay) matchers.push({ before: minDay });
  if (maxDay) matchers.push({ after: maxDay });
  return matchers.length > 0 ? matchers : undefined;
}

// Keeps a calendar's month inside the months that hold pickable days
export function clampMonth(month: Date, minDay?: Date, maxDay?: Date): Date {
  const monthStart = startOfMonth(month);
  if (minDay && isBefore(monthStart, startOfMonth(minDay))) return minDay;
  if (maxDay && isAfter(monthStart, startOfMonth(maxDay))) return maxDay;
  return month;
}

export function latest(dates: Array<Date | undefined>): Date | undefined {
  const values = dates.filter((value): value is Date => !!value);
  return values.length > 0 ? latestDate(values) : undefined;
}

export function earliest(dates: Array<Date | undefined>): Date | undefined {
  const values = dates.filter((value): value is Date => !!value);
  return values.length > 0 ? earliestDate(values) : undefined;
}

// A locale tag Intl accepts (en_US → en-US), else en-US
export function safeLocaleCode(code: string | null | undefined): string {
  const normalized = (code ?? '').trim().replace(/_/g, '-');
  if (!normalized) return FALLBACK_LOCALE;
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(normalized).length > 0 ? normalized : FALLBACK_LOCALE;
  } catch {
    return FALLBACK_LOCALE;
  }
}

// The languages written right to left, and the scripts that are
const RTL_LANGUAGES = new Set(['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'iw', 'ks', 'ps', 'sd', 'ug', 'ur', 'yi']);
const RTL_SCRIPTS = new Set(['arab', 'hebr', 'thaa', 'syrc', 'nkoo', 'adlm', 'rohg']);

// Whether the locale writes right to left (ar, he, fa, ur…), by its language or an explicit script (pa-Arab)
export function textDirection(localeCode: string): TextDirection {
  const [language, ...subtags] = safeLocaleCode(localeCode).toLowerCase().split('-');
  if (subtags.some((subtag) => subtag.length === 4 && RTL_SCRIPTS.has(subtag))) return 'rtl';
  if (subtags.some((subtag) => subtag === 'latn' || subtag === 'cyrl')) return 'ltr';
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

const capitalize = (text: string, code: string) => text.charAt(0).toLocaleUpperCase(code) + text.slice(1);
const literalText = (value: string | undefined) => value?.replace(BIDI_MARKS, '').trim() ?? '';
// A formatted part's type as a plain string: the ES2020 typings name no day period
const partType = (part: Intl.DateTimeFormatPart): string => part.type;
const partTypes = (parts: Intl.DateTimeFormatPart[]) => parts.map(partType);
const isDateSegment = (type: string): type is DateSegment => type === 'day' || type === 'month' || type === 'year';
// The time box a formatted part fills, if any
const timeSegmentOf = (type: string): TimeSegment[] =>
  type === 'hour' || type === 'minute' ? [type] : type === 'dayPeriod' ? ['period'] : [];

function fieldNames(code: string): Intl.DisplayNames | undefined {
  try {
    return new Intl.DisplayNames(code, { type: 'dateTimeField' });
  } catch {
    return undefined;
  }
}

export interface DateSegmentLayout {
  // The order the locale writes a short numeric date in: en-US month/day/year, de day.month.year, sv year-month-day
  order: DateSegment[];
  separator: string;
  // Each box's empty hint in the locale's letters where it writes Latin script (TT.MM.JJJJ, JJ/MM/AAAA), else DD/MM/YYYY
  placeholders: Record<DateSegment, string>;
  // Each box's name for assistive tech, in the locale's language
  names: Record<DateSegment, string>;
  // Which way the boxes read: an Arabic date runs right to left
  direction: TextDirection;
}

export function dateSegmentLayout(localeCode: string): DateSegmentLayout {
  const code = safeLocaleCode(localeCode);
  const parts = new Intl.DateTimeFormat(code, { day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(
    SAMPLE_DATE,
  );
  const order = parts.map((part) => part.type).filter(isDateSegment);
  const separator = literalText(parts.find((part) => part.type === 'literal')?.value) || '/';
  const names = fieldNames(code);

  const placeholders = { ...FALLBACK_DATE_PLACEHOLDERS };
  const segmentNames = { ...FALLBACK_DATE_NAMES };
  for (const segment of FALLBACK_DATE_ORDER) {
    const name = names?.of(segment);
    if (!name) continue;
    segmentNames[segment] = capitalize(name, code);
    const initial = name.charAt(0).toLocaleUpperCase(code);
    if (/^\p{Script=Latin}$/u.test(initial)) placeholders[segment] = initial.repeat(DATE_SEGMENT_LENGTHS[segment]);
  }

  return {
    order: order.length === 3 ? order : FALLBACK_DATE_ORDER,
    separator,
    placeholders,
    names: segmentNames,
    direction: textDirection(code),
  };
}

export interface TimeSegmentLayout {
  // Whether the locale writes a 12-hour clock with a day period (AM/PM)
  hour12: boolean;
  // The order of the boxes: the day period leads in ko/ja/zh, follows elsewhere
  order: TimeSegment[];
  separator: string;
  periods: Record<TimePeriod, string>;
  names: Record<TimeSegment, string>;
  direction: TextDirection;
}

export function timeSegmentLayout(localeCode: string): TimeSegmentLayout {
  const code = safeLocaleCode(localeCode);
  // A 12-hour locale writes its own time with a day period (AM/PM)
  const hour12 = partTypes(
    new Intl.DateTimeFormat(code, { hour: 'numeric', minute: '2-digit' }).formatToParts(SAMPLE_DATE),
  ).includes('dayPeriod');
  const parts = new Intl.DateTimeFormat(code, { hour: '2-digit', minute: '2-digit', hour12 }).formatToParts(
    SAMPLE_DATE,
  );
  const order = partTypes(parts).flatMap(timeSegmentOf);
  const hourIndex = parts.findIndex((part) => part.type === 'hour');
  const separator = literalText(parts[hourIndex + 1]?.type === 'literal' ? parts[hourIndex + 1].value : ':') || ':';

  const periodOf = (hours: number) =>
    new Intl.DateTimeFormat(code, { hour: 'numeric', hour12: true })
      .formatToParts(new Date(2000, 0, 1, hours))
      .find((part) => partType(part) === 'dayPeriod')?.value;
  const names = fieldNames(code);
  const nameOf = (segment: TimeSegment) => {
    const name = names?.of(segment === 'period' ? 'dayPeriod' : segment);
    return name ? capitalize(name, code) : FALLBACK_TIME_NAMES[segment];
  };

  const expected: TimeSegment[] = hour12 ? ['hour', 'minute', 'period'] : ['hour', 'minute'];
  return {
    hour12,
    order: order.length === expected.length ? order : expected,
    separator,
    periods: { am: literalText(periodOf(9)) || 'AM', pm: literalText(periodOf(21)) || 'PM' },
    names: { hour: nameOf('hour'), minute: nameOf('minute'), period: nameOf('period') },
    direction: textDirection(code),
  };
}

// "Yesterday" / "Today" / "Tomorrow" in the locale's language, for a day offset from today
export function relativeDayLabel(offset: number, localeCode: string): string {
  const code = safeLocaleCode(localeCode);
  return capitalize(new Intl.RelativeTimeFormat(code, { numeric: 'auto' }).format(offset, 'day'), code);
}

// The boxes of a HH:mm time (24-hour), in the clock the locale writes
export function toTimeParts(time: string, hour12: boolean): TimeParts {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return { hour: '', minute: '', period: 'am' };
  const hours = Number(match[1]);
  if (!hour12) return { hour: match[1], minute: match[2], period: hours < 12 ? 'am' : 'pm' };
  const clockHour = hours % 12 === 0 ? 12 : hours % 12;
  return { hour: String(clockHour).padStart(2, '0'), minute: match[2], period: hours < 12 ? 'am' : 'pm' };
}

// The HH:mm (24-hour) the boxes spell, once hour and minute are complete
export function timeFromParts(parts: TimeParts, hour12: boolean): string | undefined {
  if (parts.hour.length !== 2 || parts.minute.length !== 2) return undefined;
  const hour = Number(parts.hour);
  const hours = hour12 ? (hour % 12) + (parts.period === 'pm' ? 12 : 0) : hour;
  return `${String(hours).padStart(2, '0')}:${parts.minute}`;
}

// The parts after typing into the hour or minute, or undefined when refused: an hour past 23 (or 00 and past 12 on a
// 12-hour clock), a minute past 59
export function typeTimePart(
  parts: TimeParts,
  segment: 'hour' | 'minute',
  value: string,
  hour12: boolean,
): TimeParts | undefined {
  const typed = typedDigits(value, TIME_DIGIT_LENGTH);
  if (typed.length === 2) {
    const number = Number(typed);
    if (segment === 'minute' && number > 59) return undefined;
    if (segment === 'hour' && (hour12 ? number < 1 || number > 12 : number > 23)) return undefined;
  }
  return { ...parts, [segment]: typed };
}
