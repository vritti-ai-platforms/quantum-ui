import type React from 'react';
import type { FilterCondition } from '../../types/conditions';
import { DateTimeFilter } from '../DateTime';
import type { ActivityFormatter } from './activityFormat';

export interface ActivityDayBounds {
  first: string;
  last: string;
}

interface ActivityGoToDateProps {
  jump: string | null;
  bounds: ActivityDayBounds | null;
  timeZone: string;
  formatIn: ActivityFormatter;
  onGoTo: (jump: string | null) => void;
}

const GO_TO_FIELD = 'goTo';
const MINUTE_MS = 60_000;
const END_OF_DAY_TIME = '23:59';

// Reads a YYYY-MM-DD day as the local calendar date the filter's bounds take
function localDateOf(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

// Returns the last minute a jump point shows, the moment the filter holds for it
function lastShownMinuteOf(jump: string): string {
  return new Date(Date.parse(jump) - MINUTE_MS).toISOString();
}

// Returns the jump point that shows everything up to and including the minute picked
function jumpAfterMinute(picked: string): string {
  const pickedMinute = Math.floor(Date.parse(picked) / MINUTE_MS) * MINUTE_MS;
  return new Date(pickedMinute + MINUTE_MS).toISOString();
}

// Picks a date and time between the first and the last activity to jump the list there; its ✕ goes back to the latest
export const ActivityGoToDate: React.FC<ActivityGoToDateProps> = ({ jump, bounds, timeZone, formatIn, onGoTo }) => {
  const condition: FilterCondition | null =
    jump === null ? null : { field: GO_TO_FIELD, operator: 'lt', value: lastShownMinuteOf(jump) };

  // Shows a whole day picked as the day, else the minute the list starts at
  const valueText = (held: string) => {
    const endsDay = formatIn(Date.parse(held), 'HH:mm') === END_OF_DAY_TIME;
    return formatIn(Date.parse(held), endsDay ? 'EEE, d MMM yyyy' : 'd MMM yyyy, h:mm a');
  };

  return (
    <DateTimeFilter
      name={GO_TO_FIELD}
      label="Go to date"
      operator="lt"
      value={condition}
      onChange={(picked) => onGoTo(picked === null ? null : jumpAfterMinute(picked.value))}
      minDate={bounds === null ? undefined : localDateOf(bounds.first)}
      maxDate={bounds === null ? undefined : localDateOf(bounds.last)}
      defaultTime={END_OF_DAY_TIME}
      timeZone={timeZone}
      formatValue={valueText}
      disabled={bounds === null}
    />
  );
};
