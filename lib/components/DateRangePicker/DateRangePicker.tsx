import { format, isBefore, isValid, parse, startOfDay } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef, useRef, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { Button } from '../../../shadcn/shadcnButton';
import { Calendar, type CalendarProps } from '../../../shadcn/shadcnCalendar';
import { Input } from '../../../shadcn/shadcnInput';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import { withDisabledTip } from '../../utils/disabledTip';
import { DATE_FIELD_CLASS, DateSegments, SEGMENT_SEPARATOR_CLASS } from '../DateInput/DateSegments';
import { isWithinDays, latest } from '../DateInput/dateParts';
import { initialPresetSide, RangePresetList } from '../DateInput/RangePresetList';
import {
  FUTURE_RANGE_PRESETS,
  PAST_RANGE_PRESETS,
  type RangePresetKey,
  rangePresetLabel,
  resolveRangePreset,
  workspaceToday,
} from '../DateInput/rangePresets';
import { useDateLocale } from '../DateInput/useDateLocale';
import { useDropOutsideBounds } from '../DateInput/useDropOutsideBounds';
import { ClearFooter, rangeClearActions } from '../DatePicker/ClearFooter';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

const ISO = 'yyyy-MM-dd';

// A range of days as yyyy-MM-dd strings, either end open
export interface DateRangeValue {
  from?: string;
  to?: string;
}

const parseIso = (value?: string) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parse(value, ISO, new Date());
  return isValid(date) && format(date, ISO) === value ? date : undefined;
};

export interface DateRangePickerProps {
  /** In a Form, the field holding the start (yyyy-MM-dd, null when open) */
  fromName?: string;
  /** In a Form, the field holding the end (yyyy-MM-dd, null when open) */
  toName?: string;
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  value?: DateRangeValue;
  /** Either end as yyyy-MM-dd; undefined once both are empty */
  onValueChange?: (range: DateRangeValue | undefined) => void;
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
  numberOfMonths?: number;
  /** Shows Clear start in the calendar for an optional start; off by default, like Select. With toClearable, Clear all */
  fromClearable?: boolean;
  /** Shows Clear end in the calendar for an optional end; off by default, like Select. With fromClearable, Clear all */
  toClearable?: boolean;
  /** Quick ranges beside the calendar, from the workspace's today. By default the user switches between future ranges
   * (from today, next 30 days, next month…) and past ones (last week, last 30 days…); a list of your own shows only
   * those, `false` hides them */
  presets?: RangePresetKey[] | false;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// A from–to range of days, each end typed in the field in the order the locale writes a date (the end never before the
// start) or picked on the calendar
export const DateRangePicker = forwardRef<HTMLInputElement, DateRangePickerProps>(
  (
    {
      fromName,
      toName,
      label,
      description,
      error,
      placeholder = 'Select date range',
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
      numberOfMonths = 2,
      fromClearable = false,
      toClearable = false,
      presets,
      permission,
    },
    ref,
  ) => {
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;
    const { code, locale, weekStartsOn, date: layout } = useDateLocale();
    const formatOptions = locale ? { locale } : undefined;

    const [internalOpen, setInternalOpen] = useState(false);
    const [internalValue, setInternalValue] = useState<DateRangeValue | undefined>(value);
    const current = value !== undefined ? value : internalValue;
    const minDay = minDate ? startOfDay(minDate) : undefined;
    const maxDay = maxDate ? startOfDay(maxDate) : undefined;
    // An end outside the bounds isn't shown, and is dropped from the value below
    const rawFrom = parseIso(current?.from);
    const rawTo = parseIso(current?.to);
    const inBounds = (date: Date | undefined) => (date && isWithinDays(date, minDay, maxDay) ? date : undefined);
    const range: DateRange | undefined = current ? { from: inBounds(rawFrom), to: inBounds(rawTo) } : undefined;
    const [month, setMonth] = useState<Date | undefined>(() => parseIso(value?.from));
    const toRef = useRef<HTMLInputElement>(null);

    const open = controlledOpen ?? internalOpen;
    const setOpenState = controlledOpen !== undefined ? (onOpenChange ?? (() => {})) : setInternalOpen;
    // Opening the calendar shows the range's start (else its end), whatever month it was last left on
    const setOpen = (next: boolean) => {
      const anchor = range?.from ?? range?.to;
      if (next && anchor) setMonth(anchor);
      setOpenState(next);
    };
    const inputId = id ?? fromName ?? 'date-range';

    const change = (next: DateRange | undefined) => {
      const kept =
        next?.from || next?.to
          ? { from: next.from ? format(next.from, ISO) : undefined, to: next.to ? format(next.to, ISO) : undefined }
          : undefined;
      setInternalValue(kept);
      onValueChange?.(kept);
    };

    // A start after the end drops the end
    const typeFrom = (from: Date | undefined) =>
      change({ from, to: from && range?.to && isBefore(range.to, from) ? undefined : range?.to });

    // A value with an end outside the bounds loses that end as it arrives
    useDropOutsideBounds(
      `${current?.from ?? ''}..${current?.to ?? ''}`,
      (!!rawFrom && !range?.from) || (!!rawTo && !range?.to),
      () => change(range),
    );

    // Sets the range and closes the calendar
    const settle = (next: DateRange | undefined) => {
      change(next);
      onBlur?.();
      setOpen(false);
    };

    const handleRangeSelect = (next: DateRange | undefined) => {
      change(next);
      if (next?.from && next.to && next.from.getTime() !== next.to.getTime()) {
        onBlur?.();
        setOpen(false);
      }
    };

    const formatDay = (date: Date) => format(date, 'P', formatOptions);
    // Each quick range, marked when the range is exactly its days, unavailable where it falls outside the bounds
    const isoOf = (date: Date | undefined) => (date ? format(date, ISO) : undefined);
    const today = workspaceToday();
    const toOption = (key: RangePresetKey) => {
      const { from, to } = resolveRangePreset(key, today, weekStartsOn);
      return {
        key,
        label: rangePresetLabel(key, code),
        active: isoOf(from) === current?.from && isoOf(to) === current?.to,
        disabled: !isWithinDays(from, minDay, maxDay) || (to !== undefined && !isWithinDays(to, minDay, maxDay)),
      };
    };
    const presetOptions =
      presets === false
        ? []
        : presets
          ? presets.map(toOption)
          : { past: PAST_RANGE_PRESETS.map(toOption), future: FUTURE_RANGE_PRESETS.map(toOption) };
    const hasPresets = !Array.isArray(presetOptions) || presetOptions.length > 0;
    const displayText = range?.from ? `${formatDay(range.from)} – ${range.to ? formatDay(range.to) : '…'}` : undefined;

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
              <div dir={layout.direction} className={DATE_FIELD_CLASS}>
                <DateSegments
                  value={range?.from}
                  onChange={typeFrom}
                  layout={layout}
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
                  onFilled={() => toRef.current?.focus()}
                  onLeave={() => onBlur?.()}
                />
                <span className={SEGMENT_SEPARATOR_CLASS}>–</span>
                <DateSegments
                  value={range?.to}
                  onChange={(to) => change({ from: range?.from, to })}
                  layout={layout}
                  minDay={latest([minDay, range?.from])}
                  maxDay={maxDay}
                  referenceMonth={month ?? range?.from ?? new Date()}
                  onDraftMonth={setMonth}
                  label={label ? `${label} to` : undefined}
                  disabled={disabled}
                  invalid={!!error}
                  name={toName}
                  inputRef={toRef}
                  onOpenCalendar={() => setOpen(true)}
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
                    aria-label="Select date range"
                    disabled={disabled}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <CalendarIcon />
                    <span className="sr-only">Select date range</span>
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
                  <div dir={layout.direction} className="flex">
                    {hasPresets && (
                      <RangePresetList
                        options={presetOptions}
                        initialSide={
                          Array.isArray(presetOptions)
                            ? 'future'
                            : initialPresetSide(presetOptions, range?.to ?? range?.from, today, 'future')
                        }
                        direction={layout.direction}
                        onPick={(key) => settle(resolveRangePreset(key, workspaceToday(), weekStartsOn))}
                      />
                    )}
                    <div className="flex flex-col">
                      <Calendar
                        {...calendarProps}
                        autoFocus
                        mode="range"
                        selected={range}
                        captionLayout="label"
                        numberOfMonths={numberOfMonths}
                        month={month ?? range?.from}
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
                          hasFrom: !!range?.from,
                          hasTo: !!range?.to,
                          clearFrom: () => settle({ from: undefined, to: range?.to }),
                          clearTo: () => settle({ from: range?.from, to: undefined }),
                          clearAll: () => settle(undefined),
                        })}
                      />
                    </div>
                  </div>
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

DateRangePicker.displayName = 'DateRangePicker';
