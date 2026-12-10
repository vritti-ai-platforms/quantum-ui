import type React from 'react';
import { cn } from '../../../shadcn/utils';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import { STEP_PROGRESS_HEIGHT } from '../StepProgressIndicator/constants';

export type PageContentMode = 'page' | 'compact' | 'stepper';

// Viewport px each mode leaves for the page chrome above the box
export const PAGE_CONTENT_OFFSETS: Readonly<Record<Exclude<PageContentMode, 'stepper'>, number>> = {
  page: 220,
  // Assumes an expanded StepProgressIndicator sits between the page header and the box with a gap-6 (24px) between them
  compact: 220 + STEP_PROGRESS_HEIGHT.expanded + 24,
};

export interface PageContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  // Px taken off 100vh for the box's height; wins over mode
  offset?: number;
  // Named offset: page (220) or compact (page + an expanded step bar and its gap); stepper measures where the box starts
  // and ends it at the bottom of the window, whatever sits above it
  mode?: PageContentMode;
  // Px left under a measured box; 24 by default. A measured box never gets shorter than 320px (useMeasuredHeight)
  bottomGap?: number;
}

export interface SidePanelListItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export interface PageContentPanelProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'content'> {
  children?: React.ReactNode;
  header?: React.ReactNode;
  actions?: React.ReactNode;
  content?: React.ReactNode;
  headerClassName?: string;
  contentClassName?: string;
  isLoading?: boolean;
  loadingContent?: React.ReactNode;
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
}

export interface PageContentDetailsProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'content'> {
  children?: React.ReactNode;
  content?: React.ReactNode;
  isLoading?: boolean;
  loadingContent?: React.ReactNode;
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
}

export function PanelSkeleton() {
  return (
    <div className="p-3 space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: <static list of skeletons, not dynamic>
          key={`panel-skeleton-${i}`}
          className="rounded-md border p-3 space-y-2"
        >
          <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
        </div>
      ))}
    </div>
  );
}

// Reusable selectable row button for side-panel lists.
export function SidePanelListItem({ active = false, className, type = 'button', ...props }: SidePanelListItemProps) {
  return (
    <button
      type={type}
      className={cn(
        'w-full rounded-md border px-3 py-2 text-left transition-colors',
        active ? 'bg-accent border-accent' : 'hover:bg-accent/40',
        className,
      )}
      {...props}
    />
  );
}

// A bordered container that fills available viewport height, used for split-panel layouts.
export function PageContent({
  children,
  className,
  offset,
  mode = 'page',
  bottomGap = 24,
  ...props
}: PageContentProps) {
  const isMeasured = mode === 'stepper' && offset === undefined;
  const measured = useMeasuredHeight<HTMLDivElement>({ enabled: isMeasured, bottomGap });
  const resolvedOffset = offset ?? PAGE_CONTENT_OFFSETS[mode === 'stepper' ? 'page' : mode];
  return (
    <div
      ref={measured.ref}
      className={cn('flex w-full overflow-hidden rounded-xl border bg-background', className)}
      style={{
        height: isMeasured && measured.height !== undefined ? measured.height : `calc(100vh - ${resolvedOffset}px)`,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

// Left panel region inside PageContent. Supports standard header/actions/content layout.
export function PageContentPanel({
  children,
  className,
  header,
  actions,
  content,
  headerClassName,
  contentClassName,
  isLoading,
  loadingContent,
  isEmpty,
  emptyState,
  ...props
}: PageContentPanelProps) {
  const panelBody = content ?? children;
  const hasActions = Boolean(actions);

  const showEmpty = !isLoading && isEmpty;

  const resolvedBody = isLoading ? (loadingContent ?? <PanelSkeleton />) : showEmpty ? emptyState : panelBody;

  const resolvedContentClassName = showEmpty
    ? cn('flex-1 overflow-auto flex items-center justify-center', contentClassName)
    : cn('flex-1 overflow-auto', contentClassName);

  return (
    <div className={cn('w-72 border-r flex flex-col shrink-0 overflow-hidden', className)} {...props}>
      {(header || actions) && (
        <div
          className={cn('border-b p-3', hasActions ? 'flex items-center justify-between gap-2' : '', headerClassName)}
        >
          <div className={cn('min-w-0', hasActions ? 'flex-1' : '')}>
            {typeof header === 'string' ? <div className="text-sm font-medium">{header}</div> : header}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      )}
      <div className={resolvedContentClassName}>{resolvedBody}</div>
    </div>
  );
}

// Right details region inside PageContent — precedence isLoading → loadingContent, isEmpty → emptyState, else content||children
export function PageContentDetails({
  children,
  className,
  content,
  isLoading,
  loadingContent,
  isEmpty,
  emptyState,
  ...props
}: PageContentDetailsProps) {
  const body = content ?? children;
  const showEmpty = !isLoading && isEmpty;

  const resolved = isLoading ? (loadingContent ?? <PanelSkeleton />) : showEmpty ? emptyState : body;

  const layoutClass = showEmpty
    ? 'flex-1 overflow-auto p-6 min-w-0 flex items-center justify-center'
    : 'flex-1 overflow-auto p-6 min-w-0';

  return (
    <div className={cn(layoutClass, className)} {...props}>
      {resolved}
    </div>
  );
}
