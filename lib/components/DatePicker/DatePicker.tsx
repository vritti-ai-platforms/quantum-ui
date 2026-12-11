import { format, isValid, parse, startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Button } from '../../../shadcn/shadcnButton';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { Input } from '../../../shadcn/shadcnInput';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import { withDisabledTip } from '../../utils/disabledTip';
import { DATE_FIELD_CLASS, DateSegments } from '../DateInput/DateSegments';
import { clampMonth, coerceWithinDays, earliest, isWithinDays, latest } from '../DateInput/dateParts';
import { useDateLocale } from '../DateInput/useDateLocale';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';
import { ClearFooter } from './ClearFooter';
import { RelativeDayStrip } from './RelativeDayStrip';

type DatePickerValue = string | undefined;

const ISO = 'yyyy-MM-dd';
const DEFAULT_DISPLAY = 'P';
const objectWithHasOwn = Object as ObjectConstructor & { hasOwn(target: object, key: PropertyKey): boolean };

const hasValueProp = (props: object, key: string) => objectWithHasOwn.hasOwn(props, key);
const parseIso = (value?: string) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const next = parse(value, ISO, new Date());
  return isValid(next) && format(next, ISO) === value ? next : undefined;
};
const toIso = (date?: Date) => (date ? format(date, ISO) : undefined);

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

export interface DatePickerProps {
  name?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: DatePickerValue;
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
  /** Shows a Clear action in the calendar for an optional date; off by default, like Select */
  clearable?: boolean;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>((rawProps, ref) => {
  const controlled = hasValueProp(rawProps, 'value');
  const openControlled = hasValueProp(rawProps, 'open');
  const {
    name,
    label,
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
  const { granted, locked, reason } = gate;
  // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
  const disabled = disabledProp || locked;

  const { locale, date: layout } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;

  const parsedValue = parseIso(value);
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
  const calendarDisabled = mergeDisabledMatchers(calendarDisabledProp, minDay, maxDay);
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
    const iso = toIso(next) ?? null;
    onValueChange?.(iso);
    onChange?.(iso);
  };

  const pick = (next?: Date) => {
    commit(next);
    onBlur?.();
    setOpen(false);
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
              value={selected ? format(selected, displayFormat, formatOptions) : ''}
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
            <div dir={layout.direction} className={DATE_FIELD_CLASS}>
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
          <div className="absolute inset-y-0 right-1 flex items-center">
            <Popover open={isOpen} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Select date"
                  disabled={disabled}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <CalendarIcon />
                  <span className="sr-only">Select date</span>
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
                  value={toIso(selected)}
                  isDisabled={(date) => !isWithinDays(date, minDay, maxDay)}
                  onPick={(iso) => pick(parseIso(iso))}
                />
                {clearable && (
                  <ClearFooter actions={[{ label: 'Clear', disabled: !selected, onClear: () => pick(undefined) }]} />
                )}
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

DatePicker.displayName = 'DatePicker';
