import type React from 'react';
import { cn } from '../../../shadcn/utils';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import { Skeleton } from '../Skeleton';
import { type DataTableMode, dataTableModeHeight, hidesSinglePagePagination, isMeasuredMode } from './modes';

export interface DataTableSkeletonProps {
  mode?: DataTableMode;
  columns?: number;
  rows?: number;
  // Whether the toolbar has an action button beside its view controls
  toolbarAction?: boolean;
  // Px left under a measured (stepper) table box; 24 by default, as on DataTable
  bottomGap?: number;
  className?: string;
}

// Loading placeholder mirroring <DataTable mode={…} />: the toolbar, the bordered table at the mode's height and the
// pagination (left out in compact and fill modes, as the table leaves it out when its rows fit on one page), so the page does not
// jump when the table arrives. A stepper skeleton measures its box the way the table does
export const DataTableSkeleton: React.FC<DataTableSkeletonProps> = ({
  mode = 'page',
  columns = 4,
  rows = 6,
  toolbarAction = true,
  bottomGap = 24,
  className,
}) => {
  const measuredBox = useMeasuredHeight<HTMLDivElement>({ enabled: isMeasuredMode(mode), bottomGap });
  return (
    <div className={cn('flex flex-col gap-2', mode === 'fill' && 'h-full min-h-0', className)}>
      <div className="flex items-center justify-end gap-2">
        <Skeleton className="size-8" />
        <Skeleton className="size-8" />
        <Skeleton className="size-8" />
        {toolbarAction && <Skeleton className="h-8 w-28" />}
      </div>
      <div
        ref={measuredBox.ref}
        className={cn('flex flex-col overflow-hidden rounded-lg border', mode === 'fill' && 'min-h-0 flex-1')}
        style={{ height: measuredBox.height ?? dataTableModeHeight(mode) }}
      >
        <div className="flex gap-6 border-b bg-muted/40 px-4 py-3.5">
          {Array.from({ length: columns }).map((_, columnIndex) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
            <Skeleton key={`dt-skel-th-${columnIndex}`} className="h-4 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, rowIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
          <div key={`dt-skel-tr-${rowIndex}`} className="flex gap-6 border-b px-4 py-4">
            {Array.from({ length: columns }).map((_, columnIndex) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
              <Skeleton key={`dt-skel-td-${rowIndex}-${columnIndex}`} className="h-4 flex-1" />
            ))}
          </div>
        ))}
      </div>
      {/* Compact and fill tables hide their pagination while their rows fit on one page, which they usually do */}
      {!hidesSinglePagePagination(mode) && (
        <div className="flex items-center justify-between px-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-64" />
        </div>
      )}
    </div>
  );
};
