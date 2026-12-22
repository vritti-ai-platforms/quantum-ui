import { ChevronLeft, ChevronRight } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { cn } from '../../../shadcn/utils';
import { pluralize } from '../../utils/pluralize';
import { Button } from '../Button';
import { ActivityNavigatorBar, cellBars, weekBars } from './ActivityNavigatorBar';
import { ActivityStrip } from './ActivityStrip';
import { ActivityYearCalendar } from './ActivityYearCalendar';
import {
  type ActivityCalendarCell,
  ActivityFeedCalendarViewValues,
  type ActivityFeedDrawnCalendar,
  ActivityPeriodUnitValues,
  type ActivityYearCell,
  activityPeriodOf,
  activityPeriodStart,
  activityStripCells,
  activityYearCells,
  isStripCalendar,
} from './activityCalendar';
import { LEVEL_CLASSES } from './activityCells';
import type { ActivityFormatter } from './activityFormat';

interface ActivityNavigatorProps {
  calendar: ActivityFeedDrawnCalendar;
  timeZone: string;
  seen: ReadonlySet<string>;
  onJump: (period: string) => void;
  onYearChange: (year: number) => void;
  formatIn: ActivityFormatter;
  folded?: boolean;
}

interface YearControlProps {
  year: number;
  firstYear: number;
  lastYear: number;
  onYearChange: (year: number) => void;
}

type NavigatorCells = { isStrip: true; cells: ActivityCalendarCell[] } | { isStrip: false; cells: ActivityYearCell[] };

const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

// Draws the year shown with arrows to the years either side, within the history
const YearControl: React.FC<YearControlProps> = ({ year, firstYear, lastYear, onYearChange }) => (
  <div className="flex items-center gap-1 text-sm font-semibold tabular-nums">
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label="Previous year"
      disabled={year <= firstYear}
      disabledTip="No earlier activity"
      onClick={() => onYearChange(year - 1)}
    >
      <ChevronLeft />
    </Button>
    <span>{year}</span>
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label="Next year"
      disabled={year >= lastYear}
      disabledTip="No later activity"
      onClick={() => onYearChange(year + 1)}
    >
      <ChevronRight />
    </Button>
  </div>
);

// Draws the shades from less to more and the outline of the days on screen
const Legend: React.FC = () => (
  <span aria-hidden className="flex items-center gap-1">
    Less
    {LEGEND_LEVELS.map((level) => (
      <span key={level} className={cn('size-2.5 rounded-sm', LEVEL_CLASSES[level])} />
    ))}
    More
    <span className="mr-1 ml-3 size-2.5 rounded-sm bg-primary/45 ring-2 ring-primary ring-offset-1 ring-offset-card" />
    On screen
  </span>
);

// Draws the navigator over a feed's history, as a card or, folded, as the thin bar pinned over a scrolled list
export const ActivityNavigator: React.FC<ActivityNavigatorProps> = ({
  calendar,
  timeZone,
  seen,
  onJump,
  onYearChange,
  formatIn,
  folded = false,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const firstDay = activityPeriodOf(calendar.first, ActivityPeriodUnitValues.DAY, timeZone);
  const lastDay = activityPeriodOf(calendar.last, ActivityPeriodUnitValues.DAY, timeZone);
  const isSingleDay = firstDay === lastDay;
  const isHourly = calendar.view === ActivityFeedCalendarViewValues.HOURS;
  const total = calendar.slots.reduce((sum, slot) => sum + slot.count, 0);
  const activeDays = new Set(calendar.slots.map((slot) => slot.period.slice(0, firstDay.length))).size;
  const drawn: NavigatorCells = isStripCalendar(calendar)
    ? { isStrip: true, cells: activityStripCells(calendar, timeZone) }
    : { isStrip: false, cells: activityYearCells(calendar, timeZone) };
  const dayText = (day: string) => formatIn(activityPeriodStart(day, timeZone), 'd MMM yyyy');
  const datesText = isSingleDay ? dayText(firstDay) : `${dayText(firstDay)} – ${dayText(lastDay)}`;
  const activeDaysText = isSingleDay ? '' : ` on ${pluralize('day', activeDays, true)}`;
  const hint = isHourly ? 'Click an hour to see its activity' : 'Click a day to see its activity';

  // Changes the year shown, forgetting what was hovered in the old one
  const changeYear = (year: number) => {
    setHoveredLabel(null);
    onYearChange(year);
  };

  const title = isStripCalendar(calendar) ? (
    <>
      Activity
      <span className="ml-1.5 font-normal text-muted-foreground">
        {datesText} · {pluralize('activity', total, true)}
        {activeDaysText}
      </span>
    </>
  ) : (
    <>
      Activity in {calendar.year}
      <span className="ml-1.5 font-normal text-muted-foreground">· {pluralize('activity', total, true)}</span>
    </>
  );

  const card = (
    <div className="rounded-xl border border-border bg-card px-4 pt-3 pb-2.5 shadow-xs">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {!isStripCalendar(calendar) && (
          <YearControl
            year={calendar.year}
            firstYear={Number(firstDay.slice(0, 4))}
            lastYear={Number(lastDay.slice(0, 4))}
            onYearChange={changeYear}
          />
        )}
      </div>
      {drawn.isStrip ? (
        <ActivityStrip
          cells={drawn.cells}
          isHourly={isHourly}
          isSingleDay={isSingleDay}
          seen={seen}
          onJump={onJump}
          onHover={setHoveredLabel}
          formatIn={formatIn}
        />
      ) : (
        <ActivityYearCalendar
          cells={drawn.cells}
          seen={seen}
          onJump={onJump}
          onHover={setHoveredLabel}
          formatIn={formatIn}
        />
      )}
      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span aria-live="polite">{hoveredLabel === null ? hint : hoveredLabel}</span>
        {!drawn.isStrip && <Legend />}
      </div>
    </div>
  );

  if (!folded) return card;

  const bars = drawn.isStrip ? cellBars(drawn.cells, seen) : weekBars(drawn.cells, seen);
  return <ActivityNavigatorBar title={title} bars={bars} card={card} />;
};
