import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { useState } from 'react';
import { cn } from '../../../shadcn/utils';
import type { ActivityCalendarCell, ActivityYearCell } from './activityCalendar';
import { useNavigatorTransition } from './activityFormat';

export const NAVIGATOR_BAR_HEIGHT_PX = 40;

export interface MiniBar {
  key: string;
  count: number;
  isSeen: boolean;
}

interface ActivityNavigatorBarProps {
  title: React.ReactNode;
  bars: MiniBar[];
  card: React.ReactNode;
}

const SHORTEST_MINI_BAR_PERCENT = 20;

// Returns a year calendar's weeks as bars, each holding its days' activities
export function weekBars(cells: ActivityYearCell[], seen: ReadonlySet<string>): MiniBar[] {
  const bars: MiniBar[] = [];
  for (const cell of cells) {
    if (bars[cell.week] === undefined) bars[cell.week] = { key: `week-${cell.week}`, count: 0, isSeen: false };
    const bar = bars[cell.week];
    if (!cell.outside) bar.count += cell.count;
    if (seen.has(cell.period)) bar.isSeen = true;
  }
  return bars;
}

// Returns a strip's hours or days as bars
export function cellBars(cells: ActivityCalendarCell[], seen: ReadonlySet<string>): MiniBar[] {
  return cells.map((cell) => ({ key: cell.period, count: cell.count, isSeen: seen.has(cell.period) }));
}

// Draws the bar's small strip: the same history in thin bars, the ones on screen in full colour
const MiniStrip: React.FC<{ bars: MiniBar[] }> = ({ bars }) => {
  const busiest = bars.reduce((most, bar) => Math.max(most, bar.count), 1);
  return (
    <span aria-hidden className="flex h-5 min-w-0 flex-1 items-end gap-px">
      {bars.map((bar) => {
        if (bar.count === 0) return <span key={bar.key} className="h-0.5 min-w-px flex-1 rounded-t-xs bg-muted" />;
        const height = SHORTEST_MINI_BAR_PERCENT + (bar.count / busiest) * (100 - SHORTEST_MINI_BAR_PERCENT);
        return (
          <span
            key={bar.key}
            className={cn('min-w-px flex-1 rounded-t-xs', bar.isSeen ? 'bg-primary' : 'bg-primary/40')}
            style={{ height: `${height}%` }}
          />
        );
      })}
    </span>
  );
};

// Draws the thin bar pinned over a scrolled list; hovering or focusing it unrolls the navigator's card over the list
export const ActivityNavigatorBar: React.FC<ActivityNavigatorBarProps> = ({ title, bars, card }) => {
  const [isOpen, setIsOpen] = useState(false);
  const transition = useNavigatorTransition();

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hovering opens the card; the bar itself is the button
    <div
      className="relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label="Show the activity calendar"
        className="flex w-full items-center gap-4 rounded-xl border border-border bg-card px-4 text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{ height: NAVIGATOR_BAR_HEIGHT_PX }}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
      >
        <span className="shrink-0 text-sm font-semibold">{title}</span>
        <MiniStrip bars={bars} />
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="card"
            initial={{ height: NAVIGATOR_BAR_HEIGHT_PX }}
            animate={{ height: 'auto' }}
            exit={{ height: NAVIGATOR_BAR_HEIGHT_PX, opacity: 0 }}
            transition={transition}
            className="absolute inset-x-0 top-0 z-10 overflow-hidden rounded-xl bg-card shadow-raised"
          >
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={transition}>
              {card}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
