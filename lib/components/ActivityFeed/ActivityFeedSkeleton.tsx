import type React from 'react';
import { cn } from '../../../shadcn/utils';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import { Skeleton } from '../Skeleton';
import { type ActivityFeedDensity, ActivityFeedDensityValues } from './useActivityFeedDensity';

export interface ActivityFeedSkeletonProps {
  density?: ActivityFeedDensity;
  bottomGap?: number;
  className?: string;
}

const BAR_HEIGHTS = [
  30, 18, 45, 22, 10, 38, 26, 14, 52, 34, 20, 12, 40, 28, 62, 24, 16, 36, 48, 20, 14, 30, 56, 26, 18, 42, 22, 12, 34,
  60, 28, 16, 44, 24, 38, 20, 50, 30, 18, 70,
];
const AXIS_MARKS = [0, 1, 2, 3, 4];
const LINE_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-2/3', 'w-1/3', 'w-3/4'];
const COMPACT_ROWS = 10;
const DETAILED_ROWS = 6;

// Returns a placeholder line's width, varied so the rows don't look stamped
function lineWidthOf(row: number): string {
  return LINE_WIDTHS[row % LINE_WIDTHS.length];
}

// Draws the navigator while its calendar loads, shaped as a day strip with its title, bars, axis and hint
export const ActivityFeedNavigatorSkeleton: React.FC = () => (
  <div className="shrink-0 rounded-xl border border-border bg-card px-4 pt-3 pb-2.5 shadow-xs">
    <div className="mb-2.5 flex h-5 items-center">
      <Skeleton className="h-4 w-64" />
    </div>
    <div className="flex h-10 items-end gap-0.5">
      {BAR_HEIGHTS.map((height, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder bars
        <Skeleton key={index} className="flex-1 rounded-t-sm rounded-b-none" style={{ height: `${height}%` }} />
      ))}
    </div>
    <div className="mt-1.5 flex h-4 items-center justify-between">
      {AXIS_MARKS.map((mark) => (
        <Skeleton key={mark} className="h-3 w-10" />
      ))}
    </div>
    <div className="mt-2 flex h-4 items-center">
      <Skeleton className="h-3 w-40" />
    </div>
  </div>
);

// Draws placeholder rows shaped like the density: Detailed's time, rail icon and two lines, or Compact's single line
export const ActivityFeedRowsSkeleton: React.FC<{ density: ActivityFeedDensity }> = ({ density }) => {
  const isCompact = density === ActivityFeedDensityValues.COMPACT;
  const rows = Array.from({ length: isCompact ? COMPACT_ROWS : DETAILED_ROWS }, (_, row) => row);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5 py-1.5">
        <Skeleton className="h-3.5 w-44" />
        <Skeleton className="h-4 w-5 rounded-full" />
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>
      {isCompact ? (
        <div className="flex flex-col">
          {rows.map((row) => (
            <div key={row} className="flex items-center gap-3 py-1.5">
              <Skeleton className="size-5.5 rounded-md" />
              <Skeleton className={cn('h-4', lineWidthOf(row))} />
              <span className="flex-1" />
              <Skeleton className="h-3 w-12" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col">
          {rows.map((row) => {
            const isLast = row === rows.length - 1;
            return (
              <div key={row} className="flex gap-3">
                <span className="flex w-16 shrink-0 justify-end pt-2">
                  <Skeleton className="h-3 w-11" />
                </span>
                <span className="flex shrink-0 flex-col items-center">
                  <Skeleton className="size-7.5 rounded-lg" />
                  {!isLast && <span aria-hidden className="w-px flex-1 bg-border" />}
                </span>
                <div className={cn('flex min-w-0 flex-1 flex-col gap-2 pt-1.5', !isLast && 'pb-5')}>
                  <Skeleton className={cn('h-4', lineWidthOf(row))} />
                  {row % 2 === 0 && <Skeleton className="h-3 w-1/4" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Draws the feed while it first loads, laid out as the feed is, so nothing moves when the activities arrive
export const ActivityFeedSkeleton: React.FC<ActivityFeedSkeletonProps> = ({
  density = ActivityFeedDensityValues.DETAILED,
  bottomGap,
  className,
}) => {
  const listBox = useMeasuredHeight<HTMLDivElement>({ bottomGap });
  return (
    <div aria-busy className={cn('flex flex-col gap-4', className)}>
      <span className="sr-only">Loading activity</span>
      <div className="flex shrink-0 items-center justify-end gap-2">
        <Skeleton className="h-8 w-32 rounded-lg" />
        <Skeleton className="h-8 w-36 rounded-lg" />
      </div>
      <div ref={listBox.ref} className="flex flex-col" style={{ height: listBox.height }}>
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="pb-4">
            <ActivityFeedNavigatorSkeleton />
          </div>
          <ActivityFeedRowsSkeleton density={density} />
        </div>
      </div>
    </div>
  );
};
