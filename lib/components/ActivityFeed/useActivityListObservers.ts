import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  type ActivityFeedCalendar,
  ActivityFeedCalendarViewValues,
  type ActivityPeriodUnit,
  activityPeriodOf,
} from './activityCalendar';

interface SeenPeriodsOptions {
  listRef: RefObject<HTMLDivElement | null>;
  rows: readonly unknown[];
  density: string;
  unit: ActivityPeriodUnit;
  timeZone: string;
}

interface LoadMoreOptions {
  listRef: RefObject<HTMLDivElement | null>;
  sentinelRef: RefObject<HTMLDivElement | null>;
  rows: readonly unknown[];
  canLoadMore: boolean;
  onLoadMore: () => void;
}

const LOAD_AHEAD_PX = 400;

// Returns whether two sets hold the same values
function sameValues(first: ReadonlySet<string>, second: ReadonlySet<string>): boolean {
  if (first.size !== second.size) return false;
  for (const value of first) if (!second.has(value)) return false;
  return true;
}

// Returns the hours or days of the rows on screen, read as rows enter and leave the list's view
export function useSeenPeriods({ listRef, rows, density, unit, timeZone }: SeenPeriodsOptions) {
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());

  // Observes every drawn row again whenever the rows are drawn anew (a page, a jump or a density change)
  // biome-ignore lint/correctness/useExhaustiveDependencies: new rows or a new density draw new row elements
  useEffect(() => {
    const list = listRef.current;
    if (list === null || rows.length === 0) return;
    const visibleTimestamps = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const timestamp = (entry.target as HTMLElement).dataset.timestamp;
          if (timestamp === undefined) continue;
          if (entry.isIntersecting) visibleTimestamps.add(timestamp);
          else visibleTimestamps.delete(timestamp);
        }
        const periods = new Set([...visibleTimestamps].map((timestamp) => activityPeriodOf(timestamp, unit, timeZone)));
        setSeen((previous) => (sameValues(previous, periods) ? previous : periods));
      },
      { root: list },
    );
    for (const row of list.querySelectorAll('[data-timestamp]')) observer.observe(row);
    return () => observer.disconnect();
  }, [listRef, rows, density, unit, timeZone]);

  return seen;
}

// Asks for the next older page while the list's bottom is near, one page at a time and only when one may load
export function useLoadMoreNearBottom({ listRef, sentinelRef, rows, canLoadMore, onLoadMore }: LoadMoreOptions): void {
  const hasRows = rows.length > 0;
  const isNearBottomRef = useRef(false);
  const latestRef = useRef({ canLoadMore, onLoadMore });
  latestRef.current = { canLoadMore, onLoadMore };

  // Loads the next page when the bottom is near and a page may load
  const loadIfNearBottom = useCallback(() => {
    if (isNearBottomRef.current && latestRef.current.canLoadMore) latestRef.current.onLoadMore();
  }, []);

  // Watches the point just past the last row, a little before it scrolls into view
  useEffect(() => {
    const list = listRef.current;
    const sentinel = sentinelRef.current;
    if (list === null || sentinel === null || !hasRows) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        isNearBottomRef.current = entry.isIntersecting;
        loadIfNearBottom();
      },
      { root: list, rootMargin: `0px 0px ${LOAD_AHEAD_PX}px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [listRef, sentinelRef, hasRows, loadIfNearBottom]);

  // Looks again once a page arrives, for a list still too short to reach its bottom
  // biome-ignore lint/correctness/useExhaustiveDependencies: each arrived page is the moment to look again
  useEffect(() => {
    loadIfNearBottom();
  }, [rows, canLoadMore, loadIfNearBottom]);
}

// Returns whether the navigator has scrolled out of view under the pinned bar
export function useNavigatorFolded(
  listRef: RefObject<HTMLDivElement | null>,
  navigatorRef: RefObject<HTMLDivElement | null>,
  hasNavigator: boolean,
  pinnedHeightPx: number,
): boolean {
  const [isFolded, setIsFolded] = useState(false);

  // Watches the navigator against the list's top, less the pinned bar's height
  useEffect(() => {
    const list = listRef.current;
    const navigator = navigatorRef.current;
    if (list === null || navigator === null || !hasNavigator) {
      setIsFolded(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setIsFolded(!entry.isIntersecting), {
      root: list,
      rootMargin: `-${pinnedHeightPx}px 0px 0px 0px`,
    });
    observer.observe(navigator);
    return () => observer.disconnect();
  }, [listRef, navigatorRef, hasNavigator, pinnedHeightPx]);

  return isFolded;
}

// Moves a year calendar to the year the list has scrolled into, leaving its own arrows free to browse
export function useYearFollowing(
  calendar: ActivityFeedCalendar | undefined,
  seen: ReadonlySet<string>,
  onYearChange: (year: number) => void,
) {
  const followedYearRef = useRef<number | null>(null);

  // Follows the newest day on screen into another year, once per year reached
  useEffect(() => {
    if (calendar === undefined || calendar.view !== ActivityFeedCalendarViewValues.YEAR) return;
    if (seen.size === 0) return;
    const newestDay = [...seen].sort()[seen.size - 1];
    const year = Number(newestDay.slice(0, 4));
    if (year === followedYearRef.current) return;
    followedYearRef.current = year;
    if (year !== calendar.year) onYearChange(year);
  }, [calendar, seen, onYearChange]);

  // Forgets the year followed, so a jump follows its own year
  return useCallback(() => {
    followedYearRef.current = null;
  }, []);
}
