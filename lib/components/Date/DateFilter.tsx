import { format } from 'date-fns';
import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import { Calendar } from '../../../shadcn/shadcnCalendar';
import type { FilterCondition } from '../../types/conditions';
import { DateFilterTrigger } from '../DateInput/DateFilterTrigger';
import { DATE_BAR_CLASS, DateSegments } from '../DateInput/DateSegments';
import { isWithinDays, outsideDays, parseIsoDay, relativeDayLabel, toIsoDay } from '../DateInput/dateParts';
import { focusCalendarDay } from '../DateInput/focusCalendarDay';
import { PickerPopover } from '../DateInput/PickerPopover';
import { useDateLocale } from '../DateInput/useDateLocale';
import { useDropOutsideBounds } from '../DateInput/useDropOutsideBounds';
import type { FilterMode } from '../Select/contextAnchor';
import {
  RELATIVE_DAYS,
  type RelativeDay,
  RelativeDayStrip,
  relativeDayByKey,
  relativeDayOf,
  resolveRelative,
} from './RelativeDayStrip';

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
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { code, locale, date: layout } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;
  // null is only sent from the inline clear, which renders only when clearable
  const onChange = onChangeProp as ((value: DateFilterCondition | null) => void) | undefined;

  // A saved day outside the bounds is cleared as it arrives where the filter can be empty; one that can't keeps it
  const savedDate = parseIsoDay(value?.value);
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
      if (date) emit(toIsoDay(date));
    },
    [emit],
  );

  // Clears the filter from the chip — back to today when the filter always holds a date
  const clearFromChip = useCallback(() => {
    const today = RELATIVE_DAYS[1];
    onChange?.(
      defaultToToday ? { field: name, operator: 'equals', value: resolveRelative(today), preset: today.key } : null,
    );
  }, [defaultToToday, name, onChange]);

  if (!name) {
    return (
      <span className="inline-flex items-center rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive-ink">
        DateFilter: missing required `name` prop
      </span>
    );
  }

  const hasValue = selected != null;
  // Today has nothing to clear back to when clearing means today; a context selector always holds its date
  const canClear = clearable && hasValue && !(relative?.key === 'today' && defaultToToday);
  const valueText = relative
    ? relativeDayLabel(relative.offset, code)
    : hasValue
      ? format(selected, 'P', formatOptions)
      : undefined;

  return (
    <PickerPopover
      open={open}
      onOpenChange={handleOpenChange}
      opensFrom="chip"
      contentRef={contentRef}
      onOpenFocus={() => inputRef.current?.focus()}
      trigger={
        <DateFilterTrigger
          mode={mode}
          open={open}
          label={label}
          valueText={valueText}
          loading={loading}
          onClear={canClear ? clearFromChip : undefined}
          className={className}
        />
      }
    >
      <div className="flex justify-center border-b p-2">
        <DateSegments
          value={selected}
          onChange={handleSelect}
          layout={layout}
          minDay={minDate}
          maxDay={maxDate}
          referenceMonth={month ?? selected ?? new Date()}
          onDraftMonth={setMonth}
          inputRef={inputRef}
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
        disabled={outsideDays(minDate, maxDate)}
        onSelect={handleSelect}
      />
      <RelativeDayStrip
        label={label}
        value={typeof value?.value === 'string' ? value.value : undefined}
        isDisabled={(date) => !isWithinDays(date, minDate, maxDate)}
        onPick={(iso, day) => emit(iso, day)}
      />
    </PickerPopover>
  );
};
