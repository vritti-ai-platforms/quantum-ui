import { startOfDay } from 'date-fns';
import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { useWorkspaceTimeZone } from '../../hooks/useWorkspaceTimeZone';
import { ClearFooter } from '../DateInput/ClearFooter';
import { DATE_FIELD_CLASS, DateSegments } from '../DateInput/DateSegments';
import { clampMonth, earliest, isWithinDays, latest, outsideDays } from '../DateInput/dateParts';
import { PICKER_ACTIONS_CLASS, PickerDisplayInput, PickerField } from '../DateInput/PickerField';
import { CalendarButton, PickerPopover } from '../DateInput/PickerPopover';
import { hasOwnProp } from '../DateInput/props';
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
import { usePermission } from '../PermissionGate';

const DEFAULT_DISPLAY = 'P p';

// Writes an instant as an ISO string, leaving no instant empty
const toIso = (date?: Date) => (date ? date.toISOString() : undefined);

export interface DateTimePickerAnchorProps {
  value: string | undefined;
  open: boolean;
  disabled: boolean;
}

export interface DateTimePickerProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  name?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: string;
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
  /** The time a day picked or typed takes until one is typed (HH:mm); 00:00 by default */
  defaultTime?: string;
  /** The IANA time zone the date and time are read in; the workspace's by default */
  timeZone?: string;
  /** Shows Clear in the calendar, emptying the value */
  clearable?: boolean;
  /** Opens the picker from this element instead of a field (a toolbar chip): the popover then holds the typed date and
   * time above the calendar */
  anchor?: (props: DateTimePickerAnchorProps) => React.ReactElement;
}

// A date and a time in the workspace's time zone, typed in the field in the order and clock the locale writes them
// (12-hour with its day period where the locale uses one), or the day picked on the calendar at the typed time
export const DateTimePicker = forwardRef<HTMLInputElement, DateTimePickerProps>((rawProps, ref) => {
  const controlled = hasOwnProp(rawProps, 'value');
  const openControlled = hasOwnProp(rawProps, 'open');
  const {
    name,
    label,
    required,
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
    defaultTime = DEFAULT_TIME,
    timeZone: timeZoneProp,
    clearable = false,
    anchor,
  } = rawProps;

  const gate = usePermission(permission);
  const { granted, locked } = gate;
  // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
  const disabled = disabledProp || locked;

  const { locale, date: dateLayout, time: timeLayout } = useDateLocale();
  const workspaceTimeZone = useWorkspaceTimeZone();
  const timeZone = timeZoneProp ?? workspaceTimeZone ?? 'UTC';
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
  // The calendar opens on the value's month, else today's, kept within the bounds
  const [month, setMonth] = useState<Date>(() =>
    clampMonth(toCalendarDate(parsedValue, timeZone) ?? new Date(), minDay, maxDay),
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
  const calendarDisabled = outsideDays(minDay, maxDay, calendarDisabledProp);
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
    const next = withTime(day, draftTime || defaultTime, timeZone);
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

  // Empties the value and closes the calendar
  const clear = () => {
    commit(undefined);
    setDraftTime('');
    onBlur?.();
    setOpen(false);
  };

  // render = role: the role doesn't grant this field, so it doesn't exist for this user
  if (!granted) {
    return null;
  }

  const calendar = (
    <>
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
      {clearable && <ClearFooter actions={[{ label: 'Clear', disabled: !selected, onClear: clear }]} />}
    </>
  );

  // An anchor opens the picker from itself: the date and time typed at the top of the popover, the calendar under them
  if (anchor) {
    return (
      <PickerPopover
        open={isOpen === true}
        onOpenChange={setOpen}
        opensFrom="chip"
        trigger={anchor({ value: toIso(selected), open: isOpen === true, disabled: disabled === true })}
      >
        <div className="border-b border-border p-3">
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
              inputRef={ref}
              onLeave={() => onBlur?.()}
            />
            <TimeSegments
              value={draftTime}
              onChange={takeTime}
              layout={timeLayout}
              label={label ?? placeholder}
              disabled={disabled}
              onLeave={() => onBlur?.()}
            />
          </div>
        </div>
        {calendar}
      </PickerPopover>
    );
  }

  return (
    <PickerField
      label={label}
      required={required}
      inputId={inputId}
      gate={gate}
      disabled={disabled === true}
      description={description}
      error={error}
      className={className}
    >
      {disableInput ? (
        <PickerDisplayInput
          ref={ref}
          id={inputId}
          name={name}
          value={selected ? formatInTimeZone(selected, displayFormat, timeZone, locale) : ''}
          placeholder={placeholder}
          disabled={disabled === true}
          required={required}
          invalid={!!error}
          onOpen={() => setOpen(true)}
          onBlur={onBlur}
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
      <div className={PICKER_ACTIONS_CLASS}>
        <PickerPopover
          open={isOpen === true}
          onOpenChange={setOpen}
          opensFrom="field"
          trigger={<CalendarButton label="Select date and time" disabled={disabled} />}
        >
          {calendar}
        </PickerPopover>
      </div>
    </PickerField>
  );
});

DateTimePicker.displayName = 'DateTimePicker';
