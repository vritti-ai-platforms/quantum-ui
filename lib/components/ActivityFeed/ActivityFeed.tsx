import { parseISO } from 'date-fns';
import { ArrowUp, ArrowUpToLine, CalendarSearch, History } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { useMemo, useRef } from 'react';
import { cn } from '../../../shadcn/utils';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import { Button } from '../Button';
import { SegmentedControl } from '../SegmentedControl';
import { Spinner } from '../Spinner';
import { Tooltip } from '../Tooltip';
import { ActivityFeedEmpty } from './ActivityFeedEmpty';
import { ActivityFeedNavigatorSkeleton, ActivityFeedRowsSkeleton } from './ActivityFeedSkeleton';
import { ActivityGoToDate } from './ActivityGoToDate';
import { ActivityNavigator } from './ActivityNavigator';
import { NAVIGATOR_BAR_HEIGHT_PX } from './ActivityNavigatorBar';
import { ActivityRow, type ActivityRowItem } from './ActivityRow';
import {
  type ActivityFeedCalendar,
  ActivityFeedCalendarViewValues,
  ActivityPeriodUnitValues,
  activityDayTotals,
  activityPeriodEnd,
  activityPeriodOf,
  activityUnitOf,
} from './activityCalendar';
import type { ActivityFeedItem } from './activityFeed.types';
import {
  type ActivityFormatter,
  useActivityFormatter,
  useActivityTimeZone,
  useNavigatorTransition,
} from './activityFormat';
import { ACTIVITY_FEED_DENSITIES, type ActivityFeedDensity } from './useActivityFeedDensity';
import {
  useLoadMoreNearBottom,
  useNavigatorFolded,
  useSeenPeriods,
  useYearFollowing,
} from './useActivityListObservers';

export interface ActivityFeedProps {
  items: ActivityFeedItem[];
  hasMore: boolean;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  onLoadMore: () => void;
  calendar: ActivityFeedCalendar | undefined;
  onYearChange: (year: number) => void;
  jump: string | null;
  onJump: (jump: string | null) => void;
  density: ActivityFeedDensity;
  onDensityChange: (density: ActivityFeedDensity) => void;
  bottomGap?: number;
  emptyTitle?: React.ReactNode;
  emptyDescription?: React.ReactNode;
  filters?: React.ReactNode;
  timeZone?: string;
  className?: string;
}

interface DayGroup {
  day: string;
  label: string;
  items: ActivityRowItem[];
}

const DENSITY_LABELS: Record<ActivityFeedDensity, string> = { compact: 'Compact', detailed: 'Detailed' };
const PINNED_GAP_PX = 8;
const PINNED_AREA_PX = NAVIGATOR_BAR_HEIGHT_PX + PINNED_GAP_PX;

// Groups activities by the day they happened on the time zone's clock, keeping their order
function groupByDay(items: ActivityFeedItem[], formatIn: ActivityFormatter): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of items) {
    const happenedAt = parseISO(item.timestamp);
    const day = formatIn(happenedAt, 'yyyy-MM-dd');
    const row = { ...item, time: formatIn(happenedAt, 'p'), fullTime: formatIn(happenedAt, 'PPpp') };
    const lastGroup = groups[groups.length - 1];
    if (lastGroup !== undefined && lastGroup.day === day) lastGroup.items.push(row);
    else groups.push({ day, label: formatIn(happenedAt, 'EEEE, d MMMM yyyy'), items: [row] });
  }
  return groups;
}

// Shows activity newest first by day, with a navigator and Go to date to jump through it and older pages on scroll
export const ActivityFeed: React.FC<ActivityFeedProps> = ({
  items,
  hasMore,
  isLoading = false,
  isLoadingMore = false,
  onLoadMore,
  calendar,
  onYearChange,
  jump,
  onJump,
  density,
  onDensityChange,
  bottomGap,
  emptyTitle = 'No activity yet',
  emptyDescription,
  filters,
  timeZone: timeZoneProp,
  className,
}) => {
  const timeZone = useActivityTimeZone(timeZoneProp);
  const formatIn = useActivityFormatter(timeZone);
  const transition = useNavigatorTransition();
  const listBox = useMeasuredHeight<HTMLDivElement>({ bottomGap });
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const navigatorRef = useRef<HTMLDivElement>(null);

  const drawnCalendar =
    calendar !== undefined && calendar.view !== ActivityFeedCalendarViewValues.NONE ? calendar : null;
  const unit = drawnCalendar === null ? ActivityPeriodUnitValues.DAY : activityUnitOf(drawnCalendar.view);
  const groups = useMemo(() => groupByDay(items, formatIn), [items, formatIn]);
  const dayTotals = useMemo(() => (calendar === undefined ? null : activityDayTotals(calendar)), [calendar]);
  const dayBounds =
    drawnCalendar === null
      ? null
      : {
          first: activityPeriodOf(drawnCalendar.first, ActivityPeriodUnitValues.DAY, timeZone),
          last: activityPeriodOf(drawnCalendar.last, ActivityPeriodUnitValues.DAY, timeZone),
        };

  const seen = useSeenPeriods({ listRef, rows: items, density, unit, timeZone });
  useLoadMoreNearBottom({
    listRef,
    sentinelRef,
    rows: items,
    canLoadMore: hasMore && !isLoading && !isLoadingMore,
    onLoadMore,
  });
  const isNavigatorFolded = useNavigatorFolded(listRef, navigatorRef, drawnCalendar !== null, PINNED_AREA_PX);
  const forgetFollowedYear = useYearFollowing(calendar, seen, onYearChange);

  // Jumps the list to an instant, or back to the latest with null, starting it again at its top
  const jumpTo = (next: string | null) => {
    if (listRef.current !== null) listRef.current.scrollTop = 0;
    forgetFollowedYear();
    onJump(next);
  };

  // Scrolls back to the top of what's loaded, smoothly unless the user asks for reduced motion
  const scrollToTop = () => {
    if (listRef.current === null) return;
    listRef.current.scrollTo({ top: 0, behavior: transition.duration === 0 ? 'auto' : 'smooth' });
  };

  // Jumps to the end of an hour or day, so that hour or day is the first the list shows
  const jumpToPeriod = (period: string) => jumpTo(activityPeriodEnd(period, timeZone));

  const navigatorProps =
    drawnCalendar === null
      ? null
      : { calendar: drawnCalendar, timeZone, seen, onJump: jumpToPeriod, onYearChange, formatIn };

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {filters}
        <ActivityGoToDate jump={jump} bounds={dayBounds} timeZone={timeZone} formatIn={formatIn} onGoTo={jumpTo} />
        <SegmentedControl
          aria-label="Detail"
          value={density}
          onChange={onDensityChange}
          options={ACTIVITY_FEED_DENSITIES.map((option) => ({ value: option, label: DENSITY_LABELS[option] }))}
        />
      </div>

      <div ref={listBox.ref} className="relative flex flex-col" style={{ height: listBox.height }}>
        <div ref={listRef} className="min-h-0 flex-1 overflow-auto overscroll-contain">
          {calendar === undefined && (
            <div className="pb-4">
              <ActivityFeedNavigatorSkeleton />
            </div>
          )}
          {navigatorProps !== null && (
            <div ref={navigatorRef} className="pb-4">
              <ActivityNavigator {...navigatorProps} />
            </div>
          )}
          {navigatorProps !== null && (
            <div className="sticky top-0 z-20 h-0">
              <AnimatePresence>
                {isNavigatorFolded && (
                  <motion.div
                    key="pinned-bar"
                    initial={{ opacity: 0, y: -PINNED_GAP_PX }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -PINNED_GAP_PX }}
                    transition={transition}
                    className="bg-background pb-2"
                  >
                    <ActivityNavigator {...navigatorProps} folded />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {isLoading && <ActivityFeedRowsSkeleton density={density} />}
          {!isLoading && calendar !== undefined && calendar.view === ActivityFeedCalendarViewValues.NONE && (
            <ActivityFeedEmpty icon={<History />} title={emptyTitle} description={emptyDescription} />
          )}
          {!isLoading && drawnCalendar !== null && items.length === 0 && (
            <ActivityFeedEmpty
              icon={<CalendarSearch />}
              title="Nothing before this point"
              description="Go back to the latest, or pick another day."
            />
          )}
          {!isLoading && items.length > 0 && (
            <div className="flex flex-col gap-5 pb-14">
              {groups.map((group, groupIndex) => {
                const dayTotal = dayTotals === null ? undefined : dayTotals.get(group.day);
                const isJumpedDay = jump !== null && groupIndex === 0;
                return (
                  <section
                    key={group.day}
                    aria-label={group.label}
                    className="flex flex-col gap-2"
                    style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 320px' }}
                  >
                    <h4
                      className={cn(
                        'sticky z-10 flex items-center gap-2.5 bg-background/95 py-1.5 text-xs font-medium tracking-wide uppercase',
                        isNavigatorFolded ? 'top-12' : 'top-0',
                        isJumpedDay ? 'text-primary-ink' : 'text-muted-foreground',
                      )}
                    >
                      {group.label}
                      {dayTotal !== undefined && (
                        <span className="rounded-full bg-muted px-1.5 text-xs tracking-normal text-muted-foreground normal-case">
                          {dayTotal}
                        </span>
                      )}
                      <span aria-hidden className="h-px flex-1 bg-border" />
                    </h4>
                    <ol className="flex flex-col">
                      {group.items.map((item, itemIndex) => (
                        <ActivityRow
                          key={item.id}
                          item={item}
                          density={density}
                          isLast={itemIndex === group.items.length - 1}
                        />
                      ))}
                    </ol>
                  </section>
                );
              })}
              <div className="flex justify-center py-3 text-xs text-muted-foreground">
                {isLoadingMore && (
                  <span className="inline-flex items-center gap-2">
                    <Spinner className="size-3.5" /> Loading older activity
                  </span>
                )}
                {!isLoadingMore && !hasMore && (
                  <span className="inline-flex items-center gap-1.5">
                    <History className="size-3.5" /> That's the first activity
                  </span>
                )}
              </div>
            </div>
          )}
          <div ref={sentinelRef} aria-hidden className="h-px" />
        </div>
        {jump !== null && (
          <Button
            size="sm"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-raised"
            startAdornment={<ArrowUp className="size-4" />}
            onClick={() => jumpTo(null)}
          >
            Back to latest
          </Button>
        )}
        <AnimatePresence>
          {isNavigatorFolded && (
            <motion.div
              key="scroll-to-top"
              initial={{ opacity: 0, y: PINNED_GAP_PX }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: PINNED_GAP_PX }}
              transition={transition}
              className="absolute right-3 bottom-3"
            >
              <Tooltip content="Scroll to top" side="left">
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Scroll to top"
                  className="rounded-full bg-card shadow-raised"
                  onClick={scrollToTop}
                >
                  <ArrowUpToLine className="size-4" />
                </Button>
              </Tooltip>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

ActivityFeed.displayName = 'ActivityFeed';
