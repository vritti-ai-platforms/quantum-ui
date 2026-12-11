import { isBefore, startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { Button } from '../../../shadcn/shadcnButton';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { Input } from '../../../shadcn/shadcnInput';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import { useWorkspaceTimeZone } from '../../hooks/useWorkspaceTimeZone';
import { withDisabledTip } from '../../utils/disabledTip';
import { DATE_FIELD_CLASS, DateSegments, SEGMENT_SEPARATOR_CLASS } from '../DateInput/DateSegments';
import { earliest, isWithinDays, latest } from '../DateInput/dateParts';
import { TimeSegments } from '../DateInput/TimeSegments';
import { useDateLocale } from '../DateInput/useDateLocale';
import { useDropOutsideBounds } from '../DateInput/useDropOutsideBounds';
import {
  DEFAULT_TIME,
  formatInTimeZone,
  isWithinDateTimeBounds,
  parseDateTime,
  toCalendarDate,
  toZonedTime,
  withTime,
} from '../DateInput/zonedDateTime';
import { ClearFooter, rangeClearActions } from '../DatePicker/ClearFooter';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

export interface DateTimeRange {
  from?: string;
  to?: string;
}

export interface DateTimeRangePickerProps {
  /** In a Form, the field holding the start (ISO date-time, null when open) */
  fromName?: string;
  /** In a Form, the field holding the end (ISO date-time, null when open) */
  toName?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: DateTimeRange;
  onValueChange?: (range: DateTimeRange | undefined) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  calendarProps?: CalendarProps;
  className?: string;
  id?: string;
  onBlur?: () => void;
  disabled?: boolean;
  /** Shows the range read-only, picked from the calendar only; by default both ends are typed in the field */
  disableInput?: boolean;
  /** The earliest day either end can be */
  minDate?: Date;
  /** The latest day either end can be */
  maxDate?: Date;
  /** The earliest instant either end can be (ISO) */
  minDateTime?: string;
  /** The latest instant either end can be (ISO) */
  maxDateTime?: string;
  numberOfMonths?: number;
  /** Shows Clear start in the calendar for an optional start; off by default, like Select. With toClearable, Clear all */
  fromClearable?: boolean;
  /** Shows Clear end in the calendar for an optional end; off by default, like Select. With fromClearable, Clear all */
  toClearable?: boolean;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// A from–to range of date-times in the workspace's time zone, each end's date and time typed in the field in the order
// and clock the locale writes them (the end never before the start), or the days picked on the calendar
export const DateTimeRangePicker = forwardRef<HTMLInputElement, DateTimeRangePickerProps>(
  (
    {
      fromName,
      toName,
      label,
      description,
      error,
      placeholder = 'Select date & time range',
      value,
      onValueChange,
      open: controlledOpen,
      onOpenChange,
      calendarProps,
      className,
      id,
      onBlur,
      disabled: disabledProp,
      disableInput = false,
      minDate,
      maxDate,
      minDateTime,
      maxDateTime,
      numberOfMonths = 2,
      fromClearable = false,
      toClearable = false,
      permission,
    },
    ref,
  ) => {
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;
    const { locale, date: dateLayout, time: timeLayout } = useDateLocale();
    const timeZone = useWorkspaceTimeZone() ?? 'UTC';

    const [internalOpen, setInternalOpen] = useState(false);
    const [internalRange, setInternalRange] = useState<DateTimeRange | undefined>(value);
    const range = value !== undefined ? value : internalRange;
    const minDateTimeValue = parseDateTime(minDateTime);
    const maxDateTimeValue = parseDateTime(maxDateTime);
    const minDay = latest([minDate ? startOfDay(minDate) : undefined, toCalendarDate(minDateTimeValue, timeZone)]);
    const maxDay = earliest([maxDate ? startOfDay(maxDate) : undefined, toCalendarDate(maxDateTimeValue, timeZone)]);
    // Whether an end is within the days and instants either end can be
    const inBounds = (date: Date) =>
      isWithinDays(toCalendarDate(date, timeZone) ?? date, minDay, maxDay) &&
      isWithinDateTimeBounds(date, minDateTimeValue, maxDateTimeValue);
    const rawFrom = parseDateTime(range?.from);
    const rawTo = parseDateTime(range?.to);
    const from = rawFrom && inBounds(rawFrom) ? rawFrom : undefined;
    const to = rawTo && inBounds(rawTo) ? rawTo : undefined;
    const fromDay = toCalendarDate(from, timeZone);
    const toDay = toCalendarDate(to, timeZone);
    // The times typed or held for each end: a day picked or typed without one takes it, else 00:00
    const [fromTime, setFromTime] = useState(() => toZonedTime(from, timeZone));
    const [toTime, setToTime] = useState(() => toZonedTime(to, timeZone));
    const [month, setMonth] = useState<Date | undefined>(fromDay);
    const toRef = useRef<HTMLInputElement>(null);

    const open = controlledOpen ?? internalOpen;
    const setOpenState = controlledOpen !== undefined ? (onOpenChange ?? (() => {})) : setInternalOpen;
    // Opening the calendar shows the range's start (else its end), whatever month it was last left on
    const setOpen = (next: boolean) => {
      const anchor = fromDay ?? toDay;
      if (next && anchor) setMonth(anchor);
      setOpenState(next);
    };
    const inputId = id ?? fromName ?? 'date-time-range';
    const fromInstant = from?.getTime() ?? null;
    const toInstant = to?.getTime() ?? null;

    useEffect(() => {
      if (fromInstant !== null) setFromTime(toZonedTime(new Date(fromInstant), timeZone));
    }, [fromInstant, timeZone]);

    useEffect(() => {
      if (toInstant !== null) setToTime(toZonedTime(new Date(toInstant), timeZone));
    }, [toInstant, timeZone]);

    const change = (nextFrom: Date | undefined, nextTo: Date | undefined) => {
      const next = nextFrom || nextTo ? { from: nextFrom?.toISOString(), to: nextTo?.toISOString() } : undefined;
      setInternalRange(next);
      onValueChange?.(next);
    };

    // An end outside the bounds is dropped as it arrives
    useDropOutsideBounds(`${range?.from ?? ''}..${range?.to ?? ''}`, (!!rawFrom && !from) || (!!rawTo && !to), () =>
      change(from, to),
    );

    // A start outside the bounds is refused; a start after the end drops the end
    const takeFrom = (nextFrom: Date | undefined) => {
      if (nextFrom && !inBounds(nextFrom)) return;
      change(nextFrom, nextFrom && to && isBefore(to, nextFrom) ? undefined : to);
    };
    // An end outside the bounds or before the start is refused
    const takeTo = (nextTo: Date | undefined) => {
      if (nextTo && (!inBounds(nextTo) || (from && isBefore(nextTo, from)))) return;
      change(from, nextTo);
    };

    const at = (day: Date | undefined, time: string) =>
      day ? withTime(day, time || DEFAULT_TIME, timeZone) : undefined;

    // Empties the start, the end or both, with their times
    const clear = (start: boolean, end: boolean) => {
      change(start ? undefined : from, end ? undefined : to);
      if (start) setFromTime('');
      if (end) setToTime('');
      onBlur?.();
      setOpen(false);
    };

    const handleRangeSelect = (next: DateRange | undefined) => {
      const pickedFrom = at(next?.from, fromTime);
      const pickedTo = at(next?.to, toTime);
      const nextFrom = pickedFrom && inBounds(pickedFrom) ? pickedFrom : undefined;
      const nextTo = pickedTo && inBounds(pickedTo) ? pickedTo : undefined;
      change(nextFrom, nextFrom && nextTo && isBefore(nextTo, nextFrom) ? undefined : nextTo);
      if (next?.from && next.to && next.from.getTime() !== next.to.getTime()) {
        onBlur?.();
        setOpen(false);
      }
    };

    const formatEnd = (date: Date) => formatInTimeZone(date, 'P p', timeZone, locale);
    const displayText = from ? `${formatEnd(from)} – ${to ? formatEnd(to) : '…'}` : undefined;

    // render = role: the role doesn't grant this field, so it doesn't exist for this user
    if (!granted) {
      return null;
    }

    return (
      <Field data-disabled={disabled} className={className}>
        {label && (
          <FieldLabel htmlFor={inputId} className={cn(locked && 'items-center gap-1.5')}>
            {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
            {label}
          </FieldLabel>
        )}
        {withDisabledTip(
          <div className="relative">
            {disableInput ? (
              <Input
                ref={ref}
                id={inputId}
                name={fromName}
                value={displayText ?? ''}
                disabled={disabled}
                readOnly
                aria-invalid={!!error}
                placeholder={placeholder}
                className="w-full pr-10"
                onClick={() => !disabled && setOpen(true)}
                onBlur={() => onBlur?.()}
              />
            ) : (
              <div dir={dateLayout.direction} className={DATE_FIELD_CLASS}>
                <DateSegments
                  value={fromDay}
                  onChange={(day) => takeFrom(at(day, fromTime))}
                  layout={dateLayout}
                  minDay={minDay}
                  maxDay={maxDay}
                  referenceMonth={month ?? new Date()}
                  onDraftMonth={setMonth}
                  label={label ? `${label} from` : undefined}
                  id={inputId}
                  name={fromName}
                  disabled={disabled}
                  invalid={!!error}
                  inputRef={ref}
                  onOpenCalendar={() => setOpen(true)}
                  onLeave={() => onBlur?.()}
                />
                <TimeSegments
                  value={fromTime}
                  onChange={(time) => {
                    setFromTime(time);
                    if (fromDay && time) takeFrom(at(fromDay, time));
                  }}
                  layout={timeLayout}
                  label={label ? `${label} from` : undefined}
                  disabled={disabled}
                  invalid={!!error}
                  onLeave={() => onBlur?.()}
                />
                <span className={SEGMENT_SEPARATOR_CLASS}>–</span>
                <DateSegments
                  value={toDay}
                  onChange={(day) => takeTo(at(day, toTime))}
                  layout={dateLayout}
                  minDay={latest([minDay, fromDay])}
                  maxDay={maxDay}
                  referenceMonth={month ?? fromDay ?? new Date()}
                  onDraftMonth={setMonth}
                  label={label ? `${label} to` : undefined}
                  disabled={disabled}
                  invalid={!!error}
                  name={toName}
                  inputRef={toRef}
                  onOpenCalendar={() => setOpen(true)}
                  onLeave={() => onBlur?.()}
                />
                <TimeSegments
                  value={toTime}
                  onChange={(time) => {
                    setToTime(time);
                    if (toDay && time) takeTo(at(toDay, time));
                  }}
                  layout={timeLayout}
                  label={label ? `${label} to` : undefined}
                  disabled={disabled}
                  invalid={!!error}
                  onLeave={() => onBlur?.()}
                />
              </div>
            )}
            <div className="absolute inset-y-0 right-1 flex items-center">
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Select date and time range"
                    disabled={disabled}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <CalendarIcon />
                    <span className="sr-only">Select date and time range</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto overflow-hidden p-0"
                  align="end"
                  sideOffset={10}
                  // Focus goes to the selected day (the calendar's autoFocus), not the first button — the previous-month
                  // arrow, where a stray Space or Enter would move the month
                  onOpenAutoFocus={(e) => e.preventDefault()}
                >
                  <Calendar
                    {...calendarProps}
                    autoFocus
                    mode="range"
                    selected={{ from: fromDay, to: toDay }}
                    captionLayout="label"
                    numberOfMonths={numberOfMonths}
                    month={month ?? fromDay}
                    onMonthChange={setMonth}
                    startMonth={minDay}
                    endMonth={maxDay}
                    disabled={[...(minDay ? [{ before: minDay }] : []), ...(maxDay ? [{ after: maxDay }] : [])]}
                    onSelect={handleRangeSelect}
                  />
                  <ClearFooter
                    actions={rangeClearActions({
                      fromClearable,
                      toClearable,
                      hasFrom: !!from,
                      hasTo: !!to,
                      clearFrom: () => clear(true, false),
                      clearTo: () => clear(false, true),
                      clearAll: () => clear(true, true),
                    })}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>,
          locked ? lockedTip(gate) : undefined,
          disabled,
          'block w-full',
        )}
        {description && !error && <FieldDescription>{description}</FieldDescription>}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  },
);

DateTimeRangePicker.displayName = 'DateTimeRangePicker';
