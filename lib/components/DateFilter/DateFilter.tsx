import { format, isValid, parse } from 'date-fns';
import { CalendarIcon, ChevronDownIcon, X } from 'lucide-react';
import type React from 'react';
import { useCallback, useId, useRef, useState } from 'react';
import { Calendar } from '../../../shadcn/shadcnCalendar';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import type { FilterCondition } from '../../types/conditions';
import { DATE_BAR_CLASS, DateSegments } from '../DateInput/DateSegments';
import { isWithinDays, relativeDayLabel } from '../DateInput/dateParts';
import { focusCalendarDay } from '../DateInput/focusCalendarDay';
import { useDateLocale } from '../DateInput/useDateLocale';
import { useDropOutsideBounds } from '../DateInput/useDropOutsideBounds';
import {
  RELATIVE_DAYS,
  type RelativeDay,
  RelativeDayStrip,
  relativeDayByKey,
  relativeDayOf,
  resolveRelative,
} from '../DatePicker/RelativeDayStrip';
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode } from '../Select/contextAnchor';

const ISO = 'yyyy-MM-dd';

// The condition a DateFilter emits — always one YYYY-MM-DD day
export type DateFilterCondition = FilterCondition & { value: string };

interface DateFilterBaseProps {
  name: string;
  label: string;
  // Clearing returns the filter to today instead of removing it, for a date the data is always read on (an "as of")
  defaultToToday?: boolean;
  /** `filter` (default) is an applied filter chip; `context` is a DataTable context-bar selector — label and value in a
   * quiet outlined trigger. */
  mode?: FilterMode;
  loading?: boolean;
  /** The earliest day that can be picked */
  minDate?: Date;
  /** The latest day that can be picked */
  maxDate?: Date;
  className?: string;
}

// `clearable` (independent of `mode`, default `true`) decides whether the filter can be empty: a non-clearable one
// always holds a day, so `value` is required and `onChange` never receives `null`
export type DateFilterProps = DateFilterBaseProps &
  (
    | { clearable?: true; value?: FilterCondition | null; onChange?: (value: DateFilterCondition | null) => void }
    | { clearable: false; value: FilterCondition; onChange?: (value: DateFilterCondition) => void }
  );

// Parses a stored YYYY-MM-DD filter value, ignoring anything else
function parseIso(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parse(value, ISO, new Date());
  return isValid(date) ? date : undefined;
}

// Compact filter chip holding one date as YYYY-MM-DD — typed above the calendar in the locale's order, picked from the
// calendar or from the yesterday / today / tomorrow strip
export const DateFilter: React.FC<DateFilterProps> = ({
  name,
  label,
  value,
  onChange: onChangeProp,
  defaultToToday,
  mode = 'filter',
  loading = false,
  clearable = true,
  minDate,
  maxDate,
  className,
}) => {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const { code, locale, date: layout } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;
  // null is only sent from the inline clear, which renders only when clearable
  const onChange = onChangeProp as ((value: DateFilterCondition | null) => void) | undefined;

  // A saved day outside the bounds is cleared as it arrives where the filter can be empty; one that can't keeps it
  const savedDate = parseIso(value?.value);
  const dropsOutside = clearable && !!savedDate && !isWithinDays(savedDate, minDate, maxDate);
  const selected = dropsOutside ? undefined : savedDate;
  useDropOutsideBounds(String(value?.value ?? ''), dropsOutside, () => onChange?.(null));
  // A quick pick saved with the filter rolls over — the view moves it on to today's day as its saved state is read
  const savedDay = relativeDayByKey(value?.preset);
  const relative = selected ? (savedDay ?? relativeDayOf(value?.value)) : undefined;
  // The calendar's month, which follows the typing; it opens on the selected day's month
  const [month, setMonth] = useState<Date | undefined>(undefined);

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (next) setMonth(undefined);
  }, []);

  // A quick pick is saved with the day, so the filter stays on "today" tomorrow too
  const emit = useCallback(
    (next: string, day?: RelativeDay) => {
      onChange?.({ field: name, operator: 'equals', value: next, ...(day ? { preset: day.key } : {}) });
      setOpen(false);
    },
    [name, onChange],
  );

  const handleSelect = useCallback(
    (date: Date | undefined) => {
      if (date) emit(format(date, ISO));
    },
    [emit],
  );

  // Clears inline from the chip without opening the popover — back to today when the filter always holds a date
  const handleInlineClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const today = RELATIVE_DAYS[1];
      onChange?.(
        defaultToToday ? { field: name, operator: 'equals', value: resolveRelative(today), preset: today.key } : null,
      );
    },
    [defaultToToday, name, onChange],
  );

  if (!name) {
    return (
      <span className="inline-flex items-center rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive-ink">
        DateFilter: missing required `name` prop
      </span>
    );
  }

  const hasValue = selected != null;
  const isContext = mode === 'context';
  // Today has nothing to clear back to when clearing means today; a context selector always holds its date
  const canClear = clearable && hasValue && !(relative?.key === 'today' && defaultToToday);
  const valueText = relative
    ? relativeDayLabel(relative.offset, code)
    : hasValue
      ? format(selected, 'P', formatOptions)
      : undefined;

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
            <ContextAnchorText loading={loading} label={label} value={valueText} />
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

      <PopoverContent ref={contentRef} id={popoverId} className="w-auto overflow-hidden p-0" align="start">
        <div className="flex justify-center border-b p-2">
          <DateSegments
            value={selected}
            onChange={handleSelect}
            layout={layout}
            minDay={minDate}
            maxDay={maxDate}
            referenceMonth={month ?? selected ?? new Date()}
            onDraftMonth={setMonth}
            // Enter applies the typed day (an empty bar just closes); ↓ moves into the calendar
            onEnter={(date) => (date ? handleSelect(date) : setOpen(false))}
            onOpenCalendar={() => focusCalendarDay(contentRef.current)}
            label={label}
            className={DATE_BAR_CLASS}
          />
        </div>
        <Calendar
          mode="single"
          selected={selected}
          month={month ?? selected}
          onMonthChange={setMonth}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={[...(minDate ? [{ before: minDate }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
          onSelect={handleSelect}
        />
        <RelativeDayStrip
          label={label}
          value={typeof value?.value === 'string' ? value.value : undefined}
          isDisabled={(date) => !isWithinDays(date, minDate, maxDate)}
          onPick={(iso, day) => emit(iso, day)}
        />
      </PopoverContent>
    </Popover>
  );
};
