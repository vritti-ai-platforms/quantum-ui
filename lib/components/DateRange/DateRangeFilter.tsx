import { addMonths, format, isBefore, max, startOfMonth } from 'date-fns';
import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { Calendar } from '../../../shadcn/shadcnCalendar';
import type { FilterCondition } from '../../types/conditions';
import { DateFilterTrigger } from '../DateInput/DateFilterTrigger';
import { DATE_BAR_CLASS, DateSegments } from '../DateInput/DateSegments';
import { isWithinDays, latest, outsideDays, parseIsoDay, toIsoDay } from '../DateInput/dateParts';
import { focusCalendarDay } from '../DateInput/focusCalendarDay';
import { PickerPopover } from '../DateInput/PickerPopover';
import { initialPresetSide, RangePresetList } from '../DateInput/RangePresetList';
import {
  type ClosedRangePresetKey,
  FUTURE_CLOSED_RANGE_PRESETS,
  isClosedRangePresetKey,
  PAST_RANGE_PRESETS,
  rangePresetLabel,
  resolveRangePreset,
  workspaceToday,
} from '../DateInput/rangePresets';
import { useDateLocale } from '../DateInput/useDateLocale';
import { useDropOutsideBounds } from '../DateInput/useDropOutsideBounds';
import type { FilterMode } from '../Select/contextAnchor';

// The condition a DateRangeFilter emits — always a `between` over a `[from, to]` pair of YYYY-MM-DD strings, both ends
// inclusive
export type DateRangeFilterCondition = FilterCondition & { value: [string, string] };

interface DateRangeFilterBaseProps {
  name: string;
  label: string;
  /** `filter` (default) is an applied filter chip; `context` is a DataTable context-bar selector — label and range in a
   * quiet outlined trigger. */
  mode?: FilterMode;
  loading?: boolean;
  /** How many months the calendar shows side by side. Defaults to `2`. */
  numberOfMonths?: number;
  /** The earliest day that can be picked */
  minDate?: Date;
  /** The latest day that can be picked */
  maxDate?: Date;
  /** Shown in the context trigger while no range is applied */
  placeholder?: string;
  /** Quick ranges beside the calendar, saved by name so a saved filter rolls over to the period they stand for when it
   * is read. By default the user switches between past ranges (this week, last 30 days…) and future ones (next 30
   * days, next month…); a list of your own shows only those, `false` hides them */
  presets?: ClosedRangePresetKey[] | false;
  className?: string;
}

// `clearable` (independent of `mode`, default `true`) decides whether the filter can be empty: a non-clearable one
// always holds a range, so `value` is required and `onChange` never receives `null`. `onChange` fires only once both
// ends are picked.
export type DateRangeFilterProps = DateRangeFilterBaseProps &
  (
    | {
        clearable?: true;
        value?: FilterCondition | null;
        onChange?: (value: DateRangeFilterCondition | null) => void;
      }
    | { clearable: false; value: FilterCondition; onChange?: (value: DateRangeFilterCondition) => void }
  );

// Reads a stored [from, to] filter value; a range missing either end counts as no range
function parseRange(value: unknown): { from: Date; to: Date } | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const from = parseIsoDay(value[0]);
  const to = parseIsoDay(value[1]);
  return from && to ? { from, to } : undefined;
}

// The first month the calendar opens on: the one that keeps the range's end in view without hiding its start
function openingMonth(range: { from: Date; to: Date } | undefined, numberOfMonths: number): Date | undefined {
  if (!range) return undefined;
  return max([startOfMonth(range.from), startOfMonth(addMonths(range.to, -(numberOfMonths - 1)))]);
}

// Compact filter chip holding a date range as a YYYY-MM-DD pair — each end typed above the calendar in the locale's
// order or picked on it, applied only once both ends are set
export const DateRangeFilter: React.FC<DateRangeFilterProps> = ({
  name,
  label,
  value,
  onChange: onChangeProp,
  mode = 'filter',
  loading = false,
  clearable = true,
  numberOfMonths = 2,
  minDate,
  maxDate,
  placeholder,
  presets,
  className,
}) => {
  const [open, setOpen] = useState(false);
  // null is only sent from the inline clear, which renders only when clearable
  const onChange = onChangeProp as ((value: DateRangeFilterCondition | null) => void) | undefined;
  // The range being picked inside the popover; the applied value only changes once it has both ends
  const [draft, setDraft] = useState<DateRange | undefined>(undefined);
  // The calendar's first month, which follows the typing; it opens on the applied range
  const [month, setMonth] = useState<Date | undefined>(undefined);
  const toRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const fromRef = useRef<HTMLInputElement>(null);
  const { code, locale, weekStartsOn, date: layout } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;

  // A saved range outside the bounds is cleared as it arrives where the filter can be empty; one that can't keeps it
  const savedRange = parseRange(value?.value);
  const dropsOutside =
    clearable &&
    !!savedRange &&
    (!isWithinDays(savedRange.from, minDate, maxDate) || !isWithinDays(savedRange.to, minDate, maxDate));
  const applied = dropsOutside ? undefined : savedRange;
  useDropOutsideBounds(Array.isArray(value?.value) ? value.value.join('..') : '', dropsOutside, () => onChange?.(null));
  // A quick range saved with the filter — the view moves it on to the days it stands for now as its saved state is read,
  // so "this month" stays this month
  const savedPreset = applied && isClosedRangePresetKey(value?.preset) ? value.preset : undefined;

  // A half-picked range is abandoned when the popover closes, so reopening starts from the applied range again
  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) setDraft(undefined);
    if (next) setMonth(undefined);
  }, []);

  const apply = useCallback(
    (from: Date, to: Date) => {
      onChange?.({ field: name, operator: 'between', value: [toIsoDay(from), toIsoDay(to)] });
      setDraft(undefined);
    },
    [name, onChange],
  );

  // The first click starts a fresh range; the second completes it (in either order) and applies it
  const handleSelect = useCallback(
    (_range: DateRange | undefined, picked: Date) => {
      const start = draft?.from && !draft.to ? draft.from : undefined;
      if (!start) {
        setDraft({ from: picked, to: undefined });
        return;
      }
      const [from, to] = isBefore(picked, start) ? [picked, start] : [start, picked];
      apply(from, to);
      handleOpenChange(false);
    },
    [draft, apply, handleOpenChange],
  );

  // Clears the filter from the chip
  const clearFromChip = useCallback(() => onChange?.(null), [onChange]);

  // The condition a quick range stands for today, in the workspace and with the locale's first day of the week
  const presetCondition = useCallback(
    (key: ClosedRangePresetKey): DateRangeFilterCondition => {
      const { from, to } = resolveRangePreset(key, workspaceToday(), weekStartsOn);
      return { field: name, operator: 'between', value: [toIsoDay(from), toIsoDay(to)], preset: key };
    },
    [name, weekStartsOn],
  );

  if (!name) {
    return (
      <span className="inline-flex items-center rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive-ink">
        DateRangeFilter: missing required `name` prop
      </span>
    );
  }

  const hasValue = applied != null;
  const canClear = clearable && hasValue;
  const formatDay = (date: Date) => format(date, 'P', formatOptions);
  // A typed start applies with the end already set, unless it now falls after the end, which drops the end
  const typeFrom = (from: Date | undefined) => {
    const to = shown?.to;
    if (from && to && !isBefore(to, from)) apply(from, to);
    else setDraft(from ? { from, to: undefined } : undefined);
  };
  // A typed end (never before the start) applies with the start and closes the popover
  const typeTo = (to: Date | undefined) => {
    const from = shown?.from;
    if (from && to) {
      apply(from, to);
      handleOpenChange(false);
      return;
    }
    setDraft(to ? { from: undefined, to } : undefined);
  };
  const valueText = savedPreset
    ? rangePresetLabel(savedPreset, code)
    : applied
      ? `${formatDay(applied.from)} – ${formatDay(applied.to)}`
      : undefined;
  // Each quick range, marked when it is the one saved, unavailable where it falls outside the bounds
  const today = workspaceToday();
  const toOption = (key: ClosedRangePresetKey) => {
    const { from, to } = resolveRangePreset(key, today, weekStartsOn);
    return {
      key,
      label: rangePresetLabel(key, code),
      active: key === savedPreset,
      disabled: !isWithinDays(from, minDate, maxDate) || !isWithinDays(to, minDate, maxDate),
    };
  };
  const presetOptions =
    presets === false
      ? []
      : presets
        ? presets.map(toOption)
        : { past: PAST_RANGE_PRESETS.map(toOption), future: FUTURE_CLOSED_RANGE_PRESETS.map(toOption) };
  const hasPresets = !Array.isArray(presetOptions) || presetOptions.length > 0;
  // The calendar shows the draft while one is being picked, else the applied range
  const shown: DateRange | undefined = draft ?? applied;

  return (
    <PickerPopover
      open={open}
      onOpenChange={handleOpenChange}
      opensFrom="chip"
      contentRef={contentRef}
      // the keyboard lands on the start's first box, not the quick ranges beside it
      onOpenFocus={() => fromRef.current?.focus()}
      trigger={
        <DateFilterTrigger
          mode={mode}
          open={open}
          label={label}
          valueText={valueText}
          placeholder={placeholder}
          loading={loading}
          onClear={canClear ? clearFromChip : undefined}
          className={className}
        />
      }
    >
      <div dir={layout.direction} className="flex">
        {hasPresets && (
          <RangePresetList
            options={presetOptions}
            initialSide={
              Array.isArray(presetOptions) ? 'past' : initialPresetSide(presetOptions, applied?.to, today, 'past')
            }
            direction={layout.direction}
            onPick={(key) => {
              onChange?.(presetCondition(key));
              handleOpenChange(false);
            }}
          />
        )}
        <div className="flex flex-col">
          <div dir={layout.direction} className="flex items-center justify-center gap-2 border-b p-2">
            <DateSegments
              value={shown?.from}
              onChange={typeFrom}
              layout={layout}
              minDay={minDate}
              maxDay={maxDate}
              referenceMonth={month ?? shown?.from ?? new Date()}
              onDraftMonth={setMonth}
              inputRef={fromRef}
              onFilled={() => toRef.current?.focus()}
              // Enter applies the range once the end is set too, else moves on to the end; ↓ moves into the calendar
              onEnter={(from) => {
                const to = shown?.to;
                if (from && to && !isBefore(to, from)) {
                  apply(from, to);
                  handleOpenChange(false);
                } else toRef.current?.focus();
              }}
              onOpenCalendar={() => focusCalendarDay(contentRef.current)}
              label={`${label} from`}
              className={DATE_BAR_CLASS}
            />
            <span className="text-muted-foreground">–</span>
            <DateSegments
              value={shown?.to}
              onChange={typeTo}
              layout={layout}
              minDay={latest([minDate, shown?.from])}
              maxDay={maxDate}
              referenceMonth={month ?? shown?.to ?? new Date()}
              onDraftMonth={(next) => setMonth(addMonths(next, -(numberOfMonths - 1)))}
              inputRef={toRef}
              onEnter={(to) => {
                const from = shown?.from;
                if (from && to) {
                  apply(from, to);
                  handleOpenChange(false);
                }
              }}
              onOpenCalendar={() => focusCalendarDay(contentRef.current)}
              label={`${label} to`}
              className={DATE_BAR_CLASS}
            />
          </div>
          <Calendar
            mode="range"
            selected={shown}
            month={month ?? openingMonth(applied, numberOfMonths)}
            onMonthChange={setMonth}
            numberOfMonths={numberOfMonths}
            startMonth={minDate}
            endMonth={maxDate}
            disabled={outsideDays(minDate, maxDate)}
            onSelect={handleSelect}
          />
        </div>
      </div>
    </PickerPopover>
  );
};
