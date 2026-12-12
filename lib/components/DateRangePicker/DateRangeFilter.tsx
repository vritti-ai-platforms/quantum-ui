import { addMonths, format, isBefore, isValid, max, parse, startOfMonth } from 'date-fns';
import { CalendarIcon, ChevronDownIcon, X } from 'lucide-react';
import type React from 'react';
import { useCallback, useId, useRef, useState } from 'react';
import type { DateRange, Matcher } from 'react-day-picker';
import { Calendar } from '../../../shadcn/shadcnCalendar';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import type { FilterCondition } from '../../types/conditions';
import { DATE_BAR_CLASS, DateSegments } from '../DateInput/DateSegments';
import { isWithinDays, latest } from '../DateInput/dateParts';
import { focusCalendarDay } from '../DateInput/focusCalendarDay';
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
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode } from '../Select/contextAnchor';

const ISO = 'yyyy-MM-dd';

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

// Parses one stored YYYY-MM-DD end of the range, ignoring anything else
function parseIso(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parse(value, ISO, new Date());
  return isValid(date) ? date : undefined;
}

// Reads a stored [from, to] filter value; a range missing either end counts as no range
function parseRange(value: unknown): { from: Date; to: Date } | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const from = parseIso(value[0]);
  const to = parseIso(value[1]);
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
  const popoverId = useId();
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
      onChange?.({ field: name, operator: 'between', value: [format(from, ISO), format(to, ISO)] });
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

  // Clears inline from the chip without opening the popover
  const handleInlineClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange?.(null);
    },
    [onChange],
  );

  // The condition a quick range stands for today, in the workspace and with the locale's first day of the week
  const presetCondition = useCallback(
    (key: ClosedRangePresetKey): DateRangeFilterCondition => {
      const { from, to } = resolveRangePreset(key, workspaceToday(), weekStartsOn);
      return { field: name, operator: 'between', value: [format(from, ISO), format(to, ISO)], preset: key };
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
  const isContext = mode === 'context';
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
  // Days outside the allowed window can't be picked; the matchers compare whole days, ignoring the time of day
  const disabledDays: Matcher[] = [];
  if (minDate) disabledDays.push({ before: minDate });
  if (maxDate) disabledDays.push({ after: maxDate });
  // The calendar shows the draft while one is being picked, else the applied range
  const shown: DateRange | undefined = draft ?? applied;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-controls={popoverId}
          aria-expanded={open}
          className={cn(
            isContext
              ? CONTEXT_ANCHOR_CLASS
              : 'inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm whitespace-nowrap shadow-xs outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50',
            !isContext &&
              (hasValue
                ? 'border-primary/40 bg-primary/10 text-primary-ink hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/20'
                : 'border-input bg-transparent hover:bg-accent hover:text-accent-foreground'),
            className,
          )}
        >
          <CalendarIcon className={cn('size-3.5 shrink-0', isContext ? 'text-muted-foreground' : 'opacity-70')} />
          {isContext ? (
            <ContextAnchorText loading={loading} label={label} value={valueText} placeholder={placeholder} />
          ) : (
            <span className="truncate">{valueText ? `${label}: ${valueText}` : label}</span>
          )}
          {canClear ? (
            <X className="size-3.5 shrink-0 opacity-70 hover:opacity-100" onClick={handleInlineClear} />
          ) : (
            <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        ref={contentRef}
        id={popoverId}
        className="w-auto overflow-hidden p-0"
        align="start"
        // the keyboard lands on the start's first box, not the quick ranges beside it
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          fromRef.current?.focus();
        }}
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
              disabled={disabledDays.length > 0 ? disabledDays : undefined}
              onSelect={handleSelect}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
