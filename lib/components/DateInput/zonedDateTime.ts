import { TZDate, tz } from '@date-fns/tz';
import { format, isAfter, isBefore, isValid, type Locale, parseISO } from 'date-fns';

export const DEFAULT_TIME = '00:00';
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const formatInTimeZone = (date: Date, pattern: string, timeZone: string, locale?: Locale) =>
  format(date, pattern, locale ? { in: tz(timeZone), locale } : { in: tz(timeZone) });

// Whether an instant is within an earliest and latest instant, either open
export const isWithinDateTimeBounds = (date: Date, minDateTime?: Date, maxDateTime?: Date) =>
  (!minDateTime || !isBefore(date, minDateTime)) && (!maxDateTime || !isAfter(date, maxDateTime));

// An ISO date-time string as a Date, ignoring anything unparseable
export function parseDateTime(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

// The calendar day an instant falls on in the time zone, as a local midnight
export function toCalendarDate(date: Date | undefined, timeZone: string): Date | undefined {
  if (!date) return undefined;
  return new Date(
    Number(formatInTimeZone(date, 'yyyy', timeZone)),
    Number(formatInTimeZone(date, 'MM', timeZone)) - 1,
    Number(formatInTimeZone(date, 'dd', timeZone)),
  );
}

// The HH:mm an instant shows in the time zone
export const toZonedTime = (date: Date | undefined, timeZone: string) =>
  date ? formatInTimeZone(date, 'HH:mm', timeZone) : '';

// The instant a calendar day at a HH:mm wall-clock time is in the time zone
export function withTime(date: Date, time: string, timeZone: string): Date {
  const [hours, minutes] = TIME_PATTERN.test(time) ? time.split(':').map(Number) : [0, 0];
  return new Date(
    TZDate.tz(timeZone, date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes, 0, 0).getTime(),
  );
}
