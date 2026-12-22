import { format, startOfDay } from 'date-fns';
import { X } from 'lucide-react';
import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Button } from '../../../shadcn/shadcnButton';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { cn } from '../../../shadcn/utils';
import { ClearFooter } from '../DateInput/ClearFooter';
import { DATE_FIELD_CLASS, DateSegments } from '../DateInput/DateSegments';
import {
  clampMonth,
  coerceWithinDays,
  earliest,
  isWithinDays,
  latest,
  outsideDays,
  parseIsoDay,
  toIsoDay,
} from '../DateInput/dateParts';
import { PICKER_ACTIONS_CLASS, PickerDisplayInput, PickerField } from '../DateInput/PickerField';
import { CalendarButton, PickerPopover } from '../DateInput/PickerPopover';
import { hasOwnProp } from '../DateInput/props';
import { useDateLocale } from '../DateInput/useDateLocale';
import { usePermission } from '../PermissionGate';
import { RelativeDayStrip } from './RelativeDayStrip';

const DEFAULT_DISPLAY = 'P';

export interface DatePickerProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  name?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: string;
  onValueChange?: (value: string | null) => void;
  onChange?: (value: string | null) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  calendarProps?: CalendarProps;
  className?: string;
  id?: string;
  onBlur?: () => void;
  disabled?: boolean;
  /** Shows the date read-only, picked from the calendar only; by default it is typed in the field in the locale's order */
  disableInput?: boolean;
  /** The read-only field's format (date-fns, in the app's locale) */
  displayFormat?: string;
  minDate?: Date;
  maxDate?: Date;
  /** Shows a Clear action in the calendar for an optional date, and a clear button in a typed field holding one; off by
   * default, like Select */
  clearable?: boolean;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>((rawProps, ref) => {
  const controlled = hasOwnProp(rawProps, 'value');
  const openControlled = hasOwnProp(rawProps, 'open');
  const {
    name,
    label,
    required,
    description,
    error,
    placeholder = 'Select date',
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
    clearable = false,
  } = rawProps;

  const gate = usePermission(permission);
  const { granted, locked } = gate;
  // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
  const disabled = disabledProp || locked;

  const { locale, date: layout } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;

  const parsedValue = parseIsoDay(value);
  const minDay = minDate ? startOfDay(minDate) : undefined;
  const maxDay = maxDate ? startOfDay(maxDate) : undefined;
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

  const [localValue, setLocalValue] = useState<Date | undefined>(() => coerceWithinDays(parsedValue, minDay, maxDay));
  const [openState, setOpenState] = useState(false);
  const [month, setMonth] = useState<Date>(() =>
    clampMonth(parsedValue ?? minDay ?? maxDay ?? new Date(), minDay, maxDay),
  );
  const lastInvalidTimeRef = useRef<number | null>(null);

  const rawSelected = controlled ? parsedValue : localValue;
  const selected = coerceWithinDays(rawSelected, minDay, maxDay);
  const rawSelectedTime = rawSelected?.getTime() ?? null;
  const minDayTime = minDay?.getTime() ?? null;
  const maxDayTime = maxDay?.getTime() ?? null;
  const selectedTime = selected?.getTime() ?? null;
  const inputId = id ?? name ?? 'date';
  const startMonth = latest([minDay, calendarStartMonth]);
  const endMonth = earliest([maxDay, calendarEndMonth]);
  const calendarDisabled = outsideDays(minDay, maxDay, calendarDisabledProp);
  const isOpen = openControlled ? openProp : openState;
  const applyOpen = openControlled ? (onOpenChange ?? (() => {})) : setOpenState;
  // Opening the calendar shows the selected day, whatever month it was last left on
  const setOpen = (next: boolean) => {
    if (next && selected) setMonth(selected);
    applyOpen(next);
  };

  // The calendar opens on the selected day's month, else stays within the bounds
  useEffect(() => {
    if (selectedTime === null) {
      const nextMinDay = minDayTime === null ? undefined : new Date(minDayTime);
      const nextMaxDay = maxDayTime === null ? undefined : new Date(maxDayTime);
      setMonth((currentMonth) => clampMonth(currentMonth, nextMinDay, nextMaxDay));
      return;
    }
    setMonth(new Date(selectedTime));
  }, [selectedTime, minDayTime, maxDayTime]);

  // A value outside the bounds is dropped, once, and the field reports it cleared
  useEffect(() => {
    if (rawSelectedTime === null || selectedTime !== null) {
      lastInvalidTimeRef.current = null;
      return;
    }
    if (lastInvalidTimeRef.current === rawSelectedTime) return;

    lastInvalidTimeRef.current = rawSelectedTime;
    if (!controlled) setLocalValue(undefined);
    onValueChange?.(null);
    onChange?.(null);
  }, [controlled, rawSelectedTime, selectedTime, onValueChange, onChange]);

  const commit = (next?: Date) => {
    if (!controlled) setLocalValue(next);
    if (next) setMonth(next);
    const iso = next === undefined ? null : toIsoDay(next);
    onValueChange?.(iso);
    onChange?.(iso);
  };

  const pick = (next?: Date) => {
    commit(next);
    onBlur?.();
    setOpen(false);
  };

  // A typed field holding a date shows a clear button beside its calendar button when the date may be cleared
  const showClear = clearable && !disableInput && !disabled && selected !== undefined;

  // render = role: the role doesn't grant this field, so it doesn't exist for this user
  if (!granted) {
    return null;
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
          value={selected ? format(selected, displayFormat, formatOptions) : ''}
          placeholder={placeholder}
          disabled={disabled === true}
          required={required}
          invalid={!!error}
          onOpen={() => setOpen(true)}
          onBlur={onBlur}
        />
      ) : (
        <div dir={layout.direction} className={cn(DATE_FIELD_CLASS, showClear && 'pr-16')}>
          <DateSegments
            value={selected}
            onChange={commit}
            layout={layout}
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
        </div>
      )}
      <div className={PICKER_ACTIONS_CLASS}>
        {showClear && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Clear ${label ?? 'date'}`}
            className="text-muted-foreground hover:text-foreground"
            onClick={() => {
              commit(undefined);
              onBlur?.();
            }}
          >
            <X />
          </Button>
        )}
        <PickerPopover
          open={isOpen === true}
          onOpenChange={setOpen}
          opensFrom="field"
          trigger={<CalendarButton label="Select date" disabled={disabled} />}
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
            selected={selected}
            onSelect={(next) => {
              // Ignore react-day-picker's toggle-to-undefined when clicking the already-selected date (accidental
              // clear); Clear or the field empties the date
              if (!next || !isWithinDays(next, minDay, maxDay)) return;
              pick(next);
            }}
          />
          <RelativeDayStrip
            label={label ?? placeholder}
            value={selected === undefined ? undefined : toIsoDay(selected)}
            isDisabled={(date) => !isWithinDays(date, minDay, maxDay)}
            onPick={(iso) => pick(parseIsoDay(iso))}
          />
          {clearable && (
            <ClearFooter actions={[{ label: 'Clear', disabled: !selected, onClear: () => pick(undefined) }]} />
          )}
        </PickerPopover>
      </div>
    </PickerField>
  );
});

DatePicker.displayName = 'DatePicker';
