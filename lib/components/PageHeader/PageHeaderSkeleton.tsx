import type * as React from 'react';
import { cn } from '../../../shadcn/utils';
import { Skeleton } from '../Skeleton';
import type { StepProgressMode } from '../StepProgressIndicator/constants';

export interface PageHeaderSkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  showDescription?: boolean;
  showActions?: boolean;
  // Adds a step bar placeholder, for a PageHeader given a `stepper`
  showStepper?: boolean;
  // Number of steps drawn; 5 by default
  stepperSteps?: number;
  // Placeholder size: the full bar under the header row, or the compact row in place of the description
  stepperMode?: StepProgressMode;
  // Draws the toggle's placeholder at the end of the actions; false for wizards. true by default
  stepperCollapsible?: boolean;
}

// The full bar's shape: icon circle, label and progress bar per step, joined by connectors
function ExpandedStepsSkeleton({ count }: { count: number }) {
  return (
    <div className="flex w-full items-start justify-between">
      {Array.from({ length: count }).map((_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
        <div key={`step-skel-${index}`} className="contents">
          {index > 0 && <Skeleton className="mx-2 mt-4 h-0.5 flex-1" />}
          <div className="flex flex-col items-center gap-1.5">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-3.5 w-14" />
            <Skeleton className="h-1 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

// The compact row's shape: dots, then the current label and "Step n of m"
function CollapsedStepsSkeleton({ count }: { count: number }) {
  return (
    <div className="flex h-6 items-center gap-3">
      <div className="flex shrink-0 items-center gap-3 sm:gap-5">
        {Array.from({ length: count }).map((_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: <static skeleton list>
          <Skeleton key={`dot-skel-${index}`} className="size-2.5 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-3 w-16" />
    </div>
  );
}

export const PageHeaderSkeleton = ({
  showDescription = true,
  showActions = true,
  showStepper = false,
  stepperSteps = 5,
  stepperMode = 'expanded',
  stepperCollapsible = true,
  className,
  ...props
}: PageHeaderSkeletonProps) => {
  if (!showStepper) {
    return (
      <div className={cn('flex items-start justify-between gap-4', className)} {...props}>
        <div className="space-y-1">
          <Skeleton className="h-7 w-40" />
          {showDescription && <Skeleton className="h-5 w-80" />}
        </div>
        {showActions && <Skeleton className="h-8 w-14 rounded-md" />}
      </div>
    );
  }

  const isCollapsed = stepperCollapsible && stepperMode === 'collapsed';
  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <div className="flex items-start justify-between gap-4">
        <div className={cn('space-y-1', isCollapsed && 'min-w-0 flex-1')}>
          <Skeleton className="h-7 w-40" />
          {isCollapsed ? (
            <CollapsedStepsSkeleton count={stepperSteps} />
          ) : (
            showDescription && <Skeleton className="h-5 w-80" />
          )}
        </div>
        {(showActions || stepperCollapsible) && (
          <div className="flex shrink-0 items-center gap-2 self-center">
            {showActions && <Skeleton className="h-8 w-14 rounded-md" />}
            {stepperCollapsible && <Skeleton className="size-7 rounded-md" />}
          </div>
        )}
      </div>
      {!isCollapsed && <ExpandedStepsSkeleton count={stepperSteps} />}
    </div>
  );
};

PageHeaderSkeleton.displayName = 'PageHeaderSkeleton';
