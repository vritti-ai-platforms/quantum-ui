import type React from 'react';
import { useMemo } from 'react';
import { cn } from '../../../shadcn/utils';
import type { ActivityYearCell } from './activityCalendar';
import { cellLabel, focusIndexOf, isCellActive, LEVEL_CLASSES, moveFocusAmongCells } from './activityCells';
import type { ActivityFormatter } from './activityFormat';

interface ActivityYearCalendarProps {
  cells: ActivityYearCell[];
  seen: ReadonlySet<string>;
  onJump: (period: string) => void;
  onHover: (label: string | null) => void;
  formatIn: ActivityFormatter;
}

const YEAR_STEPS = { horizontal: 7, vertical: 1 };
const MAX_SQUARE_PX = 18;
const SQUARE_GAP_PX = 3;
const LABEL_COLUMN_PX = 30;
const LABELLED_WEEKDAYS = [1, 3, 5];
const FIRST_SUNDAY_OF_FEB_2026 = 1;

// Returns a weekday's short name; noon keeps the day whatever the time zone
function weekdayName(weekday: number, formatIn: ActivityFormatter): string {
  return formatIn(new Date(2026, 1, FIRST_SUNDAY_OF_FEB_2026 + weekday, 12), 'EEE');
}

// Draws a year of days as squares in week columns and weekday rows, with the months above and weekdays beside
export const ActivityYearCalendar: React.FC<ActivityYearCalendarProps> = ({
  cells,
  seen,
  onJump,
  onHover,
  formatIn,
}) => {
  const weeks = cells.length === 0 ? 1 : cells[cells.length - 1].week + 1;
  const firstDaysOfMonths = cells.filter((cell) => cell.start.getDate() === 1);
  const focusIndex = useMemo(() => focusIndexOf(cells, seen), [cells, seen]);

  return (
    <fieldset
      aria-label="Activity by day"
      className="m-0 grid min-w-0 gap-0.75 border-0 p-0"
      style={{
        gridTemplateColumns: `${LABEL_COLUMN_PX}px repeat(${weeks}, minmax(0, 1fr))`,
        maxWidth: weeks * (MAX_SQUARE_PX + SQUARE_GAP_PX) + LABEL_COLUMN_PX,
      }}
      onKeyDown={(event) => moveFocusAmongCells(event, YEAR_STEPS)}
      onMouseLeave={() => onHover(null)}
    >
      {firstDaysOfMonths.map((cell) => (
        <span
          key={`month-${cell.period}`}
          aria-hidden
          className="pb-0.5 text-xs leading-none whitespace-nowrap text-muted-foreground"
          style={{ gridColumn: cell.week + 2, gridRow: 1 }}
        >
          {formatIn(cell.start, 'MMM')}
        </span>
      ))}
      {LABELLED_WEEKDAYS.map((weekday) => (
        <span
          key={`weekday-${weekday}`}
          aria-hidden
          className="relative"
          style={{ gridColumn: 1, gridRow: weekday + 2 }}
        >
          <span className="absolute top-1/2 left-0 -translate-y-1/2 text-xs leading-none text-muted-foreground">
            {weekdayName(weekday, formatIn)}
          </span>
        </span>
      ))}
      {cells.map((cell, index) => {
        const label = cellLabel(cell, false, formatIn);
        const isActive = isCellActive(cell);
        return (
          <button
            key={cell.period}
            type="button"
            data-index={index}
            tabIndex={index === focusIndex ? 0 : -1}
            aria-label={label}
            aria-disabled={!isActive}
            className={cn(
              'aspect-square rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
              cell.outside ? 'bg-muted/40' : LEVEL_CLASSES[cell.level],
              isActive ? 'cursor-pointer hover:ring-2 hover:ring-foreground/60' : 'cursor-default',
              seen.has(cell.period) && 'ring-2 ring-primary ring-offset-1 ring-offset-card',
            )}
            style={{ gridColumn: cell.week + 2, gridRow: cell.weekday + 2 }}
            onMouseEnter={() => onHover(label)}
            onFocus={() => onHover(label)}
            onClick={() => {
              if (isActive) onJump(cell.period);
            }}
          />
        );
      })}
    </fieldset>
  );
};
