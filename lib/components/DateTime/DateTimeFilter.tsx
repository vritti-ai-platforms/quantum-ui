import { format, parseISO } from 'date-fns';
import type React from 'react';
import type { FilterCondition, FilterOperator } from '../../types/conditions';
import { DateFilterTrigger } from '../DateInput/DateFilterTrigger';
import { useDateLocale } from '../DateInput/useDateLocale';
import { parseDateTime } from '../DateInput/zonedDateTime';
import type { FilterMode } from '../Select/contextAnchor';
import { DateTimePicker } from './DateTimePicker';

export type DateTimeFilterCondition = FilterCondition & { value: string };

interface DateTimeFilterBaseProps {
  name: string;
  label: string;
  mode?: FilterMode;
  loading?: boolean;
  operator?: FilterOperator;
  minDate?: Date;
  maxDate?: Date;
  defaultTime?: string;
  timeZone?: string;
  formatValue?: (value: string) => string;
  disabled?: boolean;
  className?: string;
}

export type DateTimeFilterProps = DateTimeFilterBaseProps &
  (
    | { clearable?: true; value?: FilterCondition | null; onChange?: (value: DateTimeFilterCondition | null) => void }
    | { clearable: false; value: FilterCondition; onChange?: (value: DateTimeFilterCondition) => void }
  );

const DEFAULT_DISPLAY = 'P p';

// Reads a stored instant (ISO) out of a filter condition, ignoring anything else
function instantOf(condition: FilterCondition | null | undefined): string | undefined {
  if (condition === null || condition === undefined || typeof condition.value !== 'string') return undefined;
  return parseDateTime(condition.value) === undefined ? undefined : condition.value;
}

// Compact filter chip holding one date and time as an ISO instant — typed above the calendar in the locale's order and
// clock, or a day picked on the calendar at the typed time (else defaultTime); clears inline from the chip
export const DateTimeFilter: React.FC<DateTimeFilterProps> = ({
  name,
  label,
  value,
  onChange: onChangeProp,
  mode = 'filter',
  loading = false,
  operator = 'equals',
  clearable = true,
  minDate,
  maxDate,
  defaultTime,
  timeZone,
  formatValue,
  disabled = false,
  className,
}) => {
  const { locale } = useDateLocale();
  // null is only sent when the filter can be empty: the inline clear renders only when clearable
  const onChange = onChangeProp as ((value: DateTimeFilterCondition | null) => void) | undefined;
  const instant = instantOf(value);
  const canClear = clearable && instant !== undefined;

  // Writes the instant the chip shows, in the caller's words or the locale's date and time
  const valueText = (held: string) =>
    formatValue === undefined
      ? format(parseISO(held), DEFAULT_DISPLAY, locale ? { locale } : undefined)
      : formatValue(held);

  // Saves the instant picked, or clears the filter when the picker empties
  const change = (picked: string | undefined) => {
    if (picked === undefined) {
      if (clearable) onChange?.(null);
      return;
    }
    onChange?.({ field: name, operator, value: picked });
  };

  return (
    <DateTimePicker
      label={label}
      value={instant}
      onValueChange={change}
      minDate={minDate}
      maxDate={maxDate}
      defaultTime={defaultTime}
      timeZone={timeZone}
      disabled={disabled}
      clearable={clearable}
      anchor={({ open, disabled: anchorDisabled }) => (
        <DateFilterTrigger
          mode={mode}
          open={open}
          label={label}
          valueText={instant === undefined ? undefined : valueText(instant)}
          loading={loading}
          onClear={canClear ? () => onChange?.(null) : undefined}
          disabled={anchorDisabled}
          className={className}
        />
      )}
    />
  );
};

DateTimeFilter.displayName = 'DateTimeFilter';
