import { startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Button } from '../../../shadcn/shadcnButton';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { Input } from '../../../shadcn/shadcnInput';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import { useWorkspaceTimeZone } from '../../hooks/useWorkspaceTimeZone';
import { withDisabledTip } from '../../utils/disabledTip';
import { DATE_FIELD_CLASS, DateSegments } from '../DateInput/DateSegments';
import { clampMonth, earliest, isWithinDays, latest } from '../DateInput/dateParts';
import { TimeSegments } from '../DateInput/TimeSegments';
import { useDateLocale } from '../DateInput/useDateLocale';
import {
  DEFAULT_TIME,
  formatInTimeZone,
  isWithinDateTimeBounds,
  parseDateTime,
  toCalendarDate,
  toZonedTime,
  withTime,
} from '../DateInput/zonedDateTime';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

type DateTimePickerValue = string | undefined;

const DEFAULT_DISPLAY = 'P p';
const objectWithHasOwn = Object as ObjectConstructor & { hasOwn(target: object, key: PropertyKey): boolean };

const hasValueProp = (props: object, key: string) => objectWithHasOwn.hasOwn(props, key);
const toIso = (date?: Date) => (date ? date.toISOString() : undefined);

const mergeDisabledMatchers = (
  disabled: CalendarProps['disabled'],
  minDay?: Date,
  maxDay?: Date,
): CalendarProps['disabled'] => {
  const matchers = disabled ? (Array.isArray(disabled) ? [...disabled] : [disabled]) : [];
  if (minDay) matchers.push({ before: minDay });
  if (maxDay) matchers.push({ after: maxDay });
  return matchers.length > 0 ? matchers : undefined;
};

export interface DateTimePickerProps {
  name?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: DateTimePickerValue;
  onValueChange?: (value: string | undefined) => void;
  onChange?: (value: string | undefined) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  calendarProps?: CalendarProps;
  className?: string;
  id?: string;
  onBlur?: () => void;
  disabled?: boolean;
  /** Shows the date and time read-only, picked from the calendar only; by default both are typed in the field */
  disableInput?: boolean;
  /** The read-only field's format (date-fns, in the app's locale) */
  displayFormat?: string;
  minDate?: Date;
  maxDate?: Date;
  minDateTime?: string;
  maxDateTime?: string;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// A date and a time in the workspace's time zone, typed in the field in the order and clock the locale writes them
// (12-hour with its day period where the locale uses one), or the day picked on the calendar at the typed time
export const DateTimePicker = forwardRef<HTMLInputElement, DateTimePickerProps>((rawProps, ref) => {
  const controlled = hasValueProp(rawProps, 'value');
  const openControlled = hasValueProp(rawProps, 'open');
  const {
    name,
    label,
    description,
    error,
    placeholder = 'Select date and time',
    value,
    onValueChange,
    onChange,
    open: openProp,
    onOpenChange,
    calendarProps,
    className,
    id,
    onBlur,
    disabled: disabledProp,
    permission,
    disableInput = false,
    displayFormat = DEFAULT_DISPLAY,
    minDate,
    maxDate,
    minDateTime,
    maxDateTime,
  } = rawProps;

  const gate = usePermission(permission);
  const { granted, locked, reason } = gate;
  // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
  const disabled = disabledProp || locked;

  const { locale, date: dateLayout, time: timeLayout } = useDateLocale();
  const timeZone = useWorkspaceTimeZone() ?? 'UTC';
  const parsedValue = parseDateTime(value);
  const minDateTimeValue = parseDateTime(minDateTime);
  const maxDateTimeValue = parseDateTime(maxDateTime);
  const minDay = latest([minDate ? startOfDay(minDate) : undefined, toCalendarDate(minDateTimeValue, timeZone)]);
  const maxDay = earliest([maxDate ? startOfDay(maxDate) : undefined, toCalendarDate(maxDateTimeValue, timeZone)]);
  const {
    mode: _calendarMode,
    month: _calendarMonth,
    onMonthChange: calendarOnMonthChange,
    startMonth: calendarStartMonth,
    endMonth: calendarEndMonth,
    disabled: calendarDisabledProp,
    captionLayout: _calendarCaptionLayout,
    ...calendarRestProps
  } = calendarProps ?? {};

  const inBounds = (date: Date | undefined) =>
    date &&
    isWithinDays(toCalendarDate(date, timeZone) ?? date, minDay, maxDay) &&
    isWithinDateTimeBounds(date, minDateTimeValue, maxDateTimeValue)
      ? date
      : undefined;

  const [localValue, setLocalValue] = useState<Date | undefined>(() => inBounds(parsedValue));
  const [openState, setOpenState] = useState(false);
  const [month, setMonth] = useState<Date>(() =>
    clampMonth(toCalendarDate(parsedValue, timeZone) ?? minDay ?? maxDay ?? new Date(), minDay, maxDay),
  );
  // The time typed or held for the day: a day picked or typed without one takes it, else 00:00
  const [draftTime, setDraftTime] = useState(() => toZonedTime(parsedValue, timeZone));
  const lastInvalidTimeRef = useRef<number | null>(null);

  const rawSelected = controlled ? parsedValue : localValue;
  const selected = inBounds(rawSelected);
  const selectedDay = toCalendarDate(selected, timeZone);
  const rawSelectedTime = rawSelected?.getTime() ?? null;
  const selectedTime = selected?.getTime() ?? null;
  const inputId = id ?? name ?? 'date-time';
  const startMonth = latest([minDay, calendarStartMonth]);
  const endMonth = earliest([maxDay, calendarEndMonth]);
  const calendarDisabled = mergeDisabledMatchers(calendarDisabledProp, minDay, maxDay);
  const isOpen = openControlled ? openProp : openState;
  const applyOpen = openControlled ? (onOpenChange ?? (() => {})) : setOpenState;
  // Opening the calendar shows the selected day, whatever month it was last left on
  const setOpen = (next: boolean) => {
    if (next && selectedDay) setMonth(selectedDay);
    applyOpen(next);
  };

  useEffect(() => {
    if (selectedTime === null) return;
    const next = new Date(selectedTime);
    setDraftTime(toZonedTime(next, timeZone));
    setMonth(toCalendarDate(next, timeZone) ?? next);
  }, [selectedTime, timeZone]);

  // A value outside the bounds is dropped, once, and the field reports it cleared
  useEffect(() => {
    if (rawSelectedTime === null || selectedTime !== null) {
      lastInvalidTimeRef.current = null;
      return;
    }
    if (lastInvalidTimeRef.current === rawSelectedTime) return;

    lastInvalidTimeRef.current = rawSelectedTime;
    if (!controlled) setLocalValue(undefined);
    setDraftTime('');
    onValueChange?.(undefined);
    onChange?.(undefined);
  }, [controlled, rawSelectedTime, selectedTime, onValueChange, onChange]);

  const commit = (next?: Date) => {
    if (!controlled) setLocalValue(next);
    const iso = toIso(next);
    onValueChange?.(iso);
    onChange?.(iso);
  };

  // A day takes the typed time, else 00:00, if the result is within the bounds
  const takeDay = (day: Date | undefined) => {
    if (!day) {
      commit(undefined);
      return false;
    }
    const next = withTime(day, draftTime || DEFAULT_TIME, timeZone);
    if (!isWithinDateTimeBounds(next, minDateTimeValue, maxDateTimeValue)) return false;
    commit(next);
    return true;
  };

  // A time applies to the selected day; without one it waits for the day
  const takeTime = (time: string) => {
    setDraftTime(time);
    if (!selectedDay || !time) return;
    const next = withTime(selectedDay, time, timeZone);
    if (isWithinDateTimeBounds(next, minDateTimeValue, maxDateTimeValue)) commit(next);
  };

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
              name={name}
              value={selected ? formatInTimeZone(selected, displayFormat, timeZone, locale) : ''}
              disabled={disabled}
              readOnly
              aria-invalid={!!error}
              placeholder={placeholder}
              className="w-full pr-10"
              onClick={() => !disabled && setOpen(true)}
              onBlur={() => onBlur?.()}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown') return;
                e.preventDefault();
                setOpen(true);
              }}
            />
          ) : (
            <div dir={dateLayout.direction} className={DATE_FIELD_CLASS}>
              <DateSegments
                value={selectedDay}
                onChange={takeDay}
                layout={dateLayout}
                minDay={minDay}
                maxDay={maxDay}
                referenceMonth={month}
                onDraftMonth={(next) => setMonth(clampMonth(next, minDay, maxDay))}
                label={label ?? placeholder}
                id={inputId}
                name={name}
                disabled={disabled}
                invalid={!!error}
                inputRef={ref}
                onOpenCalendar={() => setOpen(true)}
                onLeave={() => onBlur?.()}
              />
              <TimeSegments
                value={draftTime}
                onChange={takeTime}
                layout={timeLayout}
                label={label ?? placeholder}
                disabled={disabled}
                invalid={!!error}
                onOpenCalendar={() => setOpen(true)}
                onLeave={() => onBlur?.()}
              />
            </div>
          )}
          <div className="absolute inset-y-0 right-1 flex items-center">
            <Popover open={isOpen} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Select date and time"
                  disabled={disabled}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <CalendarIcon />
                  <span className="sr-only">Select date and time</span>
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
                  {...calendarRestProps}
                  autoFocus
                  mode="single"
                  captionLayout="label"
                  startMonth={startMonth}
                  endMonth={endMonth}
                  disabled={calendarDisabled}
                  month={month}
                  onMonthChange={(nextMonth) => {
                    const safeMonth = clampMonth(nextMonth, minDay, maxDay);
                    setMonth(safeMonth);
                    calendarOnMonthChange?.(safeMonth);
                  }}
                  selected={selectedDay}
                  onSelect={(next) => {
                    if (!next || !isWithinDays(next, minDay, maxDay)) return;
                    if (!takeDay(next)) return;
                    onBlur?.();
                    setOpen(false);
                  }}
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
});

DateTimePicker.displayName = 'DateTimePicker';
