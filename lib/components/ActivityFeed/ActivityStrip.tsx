import type React from 'react';
import { useMemo } from 'react';
import { cn } from '../../../shadcn/utils';
import type { ActivityCalendarCell } from './activityCalendar';
import { cellLabel, focusIndexOf, isCellActive, moveFocusAmongCells } from './activityCells';
import type { ActivityFormatter } from './activityFormat';

interface ActivityStripProps {
  cells: ActivityCalendarCell[];
  isHourly: boolean;
  isSingleDay: boolean;
  seen: ReadonlySet<string>;
  onJump: (period: string) => void;
  onHover: (label: string | null) => void;
  formatIn: ActivityFormatter;
}

const STRIP_STEPS = { horizontal: 1, vertical: 0 };
const AXIS_SHARES = [0, 0.25, 0.5, 0.75, 1];
const SINGLE_DAY_MARK_HOURS = 6;
const TWO_DAY_MARK_HOURS = 12;
const SHORTEST_BAR_PERCENT = 25;

// Returns the cells the axis marks: six-hourly for one day, twelve-hourly for two, five evenly spaced days otherwise
function markedIndexes(cells: ActivityCalendarCell[], isHourly: boolean, isSingleDay: boolean): number[] {
  if (!isHourly) {
    const indexes = AXIS_SHARES.map((share) => Math.round(share * (cells.length - 1)));
    return [...new Set(indexes)];
  }
  const everyHours = isSingleDay ? SINGLE_DAY_MARK_HOURS : TWO_DAY_MARK_HOURS;
  const lastIndex = cells.length - 1;
  return cells.flatMap((cell, index) => {
    const isMarkedHour = cell.start.getHours() % everyHours === 0;
    const isLastOfOneDay = isSingleDay && index === lastIndex;
    return isMarkedHour || isLastOfOneDay ? [index] : [];
  });
}

// Returns an axis mark's text: the day on a day strip or at a day's start, else the hour
function markLabel(cell: ActivityCalendarCell, isHourly: boolean, isSingleDay: boolean, formatIn: ActivityFormatter) {
  const isDayStart = cell.start.getHours() === 0;
  if (!isHourly || (!isSingleDay && isDayStart)) return formatIn(cell.start, 'd MMM');
  return formatIn(cell.start, 'HH:mm');
}

// Returns where a mark sits so the first and last stay inside the strip
function markAlignment(position: number, count: number): string {
  if (position === 0) return 'translate-x-0';
  if (position === count - 1) return '-translate-x-full';
  return '-translate-x-1/2';
}

// Draws one bar per hour or day, taller for more activity and a faint dash when empty, with an axis of marks under it
export const ActivityStrip: React.FC<ActivityStripProps> = ({
  cells,
  isHourly,
  isSingleDay,
  seen,
  onJump,
  onHover,
  formatIn,
}) => {
  const busiest = cells.reduce((most, cell) => Math.max(most, cell.count), 1);
  const focusIndex = useMemo(() => focusIndexOf(cells, seen), [cells, seen]);
  const marks = markedIndexes(cells, isHourly, isSingleDay);

  return (
    <div>
      <fieldset
        aria-label={isHourly ? 'Activity by hour' : 'Activity by day'}
        className="m-0 flex h-10 min-w-0 items-end gap-0.5 border-0 p-0"
        onKeyDown={(event) => moveFocusAmongCells(event, STRIP_STEPS)}
        onMouseLeave={() => onHover(null)}
      >
        {cells.map((cell, index) => {
          const label = cellLabel(cell, isHourly, formatIn);
          const isActive = isCellActive(cell);
          const isSeen = seen.has(cell.period);
          const barHeight = SHORTEST_BAR_PERCENT + (cell.count / busiest) * (100 - SHORTEST_BAR_PERCENT);
          return (
            <button
              key={cell.period}
              type="button"
              data-index={index}
              tabIndex={index === focusIndex ? 0 : -1}
              aria-label={label}
              aria-disabled={!isActive}
              className={cn(
                'flex h-full min-w-0.5 flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive ? 'cursor-pointer hover:bg-muted' : 'cursor-default',
                isSeen && 'bg-primary/10 ring-2 ring-primary ring-inset',
              )}
              onMouseEnter={() => onHover(label)}
              onFocus={() => onHover(label)}
              onClick={() => {
                if (isActive) onJump(cell.period);
              }}
            >
              {isActive ? (
                <span
                  className={cn('block w-full max-w-3.5 rounded-t-sm', isSeen ? 'bg-primary' : 'bg-primary/70')}
                  style={{ height: `${barHeight}%` }}
                />
              ) : (
                <span className="block h-0.75 w-full max-w-3.5 rounded-sm bg-muted" />
              )}
            </button>
          );
        })}
      </fieldset>
      <div aria-hidden className="relative mt-1.5 h-4 font-mono text-xs text-muted-foreground tabular-nums">
        {marks.map((index, position) => (
          <span
            key={cells[index].period}
            className={cn('absolute whitespace-nowrap', markAlignment(position, marks.length))}
            style={{ left: `${((index + 0.5) / cells.length) * 100}%` }}
          >
            {markLabel(cells[index], isHourly, isSingleDay, formatIn)}
          </span>
        ))}
      </div>
    </div>
  );
};
