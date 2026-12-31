import { TriangleAlert } from 'lucide-react';
import type React from 'react';
import { cn } from '../../../shadcn/utils';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import { Button } from '../Button';
import { Empty } from '../Empty';
import { STEP_PROGRESS_HEIGHT } from '../StepProgressIndicator/constants';

export type PageContentMode = 'page' | 'compact' | 'tab' | 'stepper';

// Viewport px each mode leaves for the page chrome above the box; stepper has none, as it is measured
export const PAGE_CONTENT_OFFSETS: Readonly<Record<Exclude<PageContentMode, 'stepper'>, number>> = {
  page: 216,
  // The tab strip (36px) and its gap (8px); used only until the box is measured
  tab: 216 + 44,
  // Assumes an expanded StepProgressIndicator sits between the page header and the box with a gap-6 (24px) between them
  compact: 216 + STEP_PROGRESS_HEIGHT.expanded + 24,
};

export interface PageContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  // Px taken off 100vh for the box's height; wins over mode
  offset?: number;
  // Named offset: page (216) or compact (page + an expanded step bar and its gap); tab (the box is a tab's content) and
  // stepper measure where the box starts and end it at the bottom of the window, whatever sits above it
  mode?: PageContentMode;
  // Px left under a measured box; 24 by default. A measured box never gets shorter than 320px (useMeasuredHeight)
  bottomGap?: number;
}

export interface SidePanelListItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

// What a panel shows in place of its content, in this order: loading, a failed load with nothing to show, empty
export interface PanelStateProps {
  isLoading?: boolean;
  loadingContent?: React.ReactNode;
  // Shown only while the panel is also empty, so a failed refresh keeps what was loaded before
  isError?: boolean;
  // e.g. "Couldn't load categories"
  errorTitle?: string;
  // The query's refetch; without it no Retry button shows
  onRetry?: () => unknown;
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
}

export interface PageContentPanelProps extends PanelStateProps, Omit<React.HTMLAttributes<HTMLDivElement>, 'content'> {
  children?: React.ReactNode;
  header?: React.ReactNode;
  actions?: React.ReactNode;
  content?: React.ReactNode;
  headerClassName?: string;
  contentClassName?: string;
}

export interface PageContentDetailsProps
  extends PanelStateProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'content'> {
  children?: React.ReactNode;
  content?: React.ReactNode;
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

// The body for a panel's state, and whether it is a message to centre rather than the panel's own content
function panelBody(
  {
    isLoading,
    loadingContent,
    isError,
    errorTitle = "Couldn't load this",
    onRetry,
    isEmpty,
    emptyState,
  }: PanelStateProps,
  content: React.ReactNode,
): { body: React.ReactNode; isMessage: boolean } {
  if (isLoading) return { body: loadingContent ?? <PanelSkeleton />, isMessage: false };
  if (!isEmpty) return { body: content, isMessage: false };
  if (!isError) return { body: emptyState, isMessage: true };
  return {
    body: (
      <Empty
        icon={<TriangleAlert />}
        iconColor="destructive"
        title={errorTitle}
        description="Check your connection and try again."
        action={
          onRetry && (
            <Button variant="outline" size="sm" onClick={() => onRetry()}>
              Retry
            </Button>
          )
        }
      />
    ),
    isMessage: true,
  };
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
  const isMeasured = (mode === 'stepper' || mode === 'tab') && offset === undefined;
  const measured = useMeasuredHeight<HTMLDivElement>({ enabled: isMeasured, bottomGap });
  const resolvedOffset = offset ?? PAGE_CONTENT_OFFSETS[mode === 'stepper' ? 'page' : mode];
  return (
    <div
      ref={measured.ref}
      className={cn('flex w-full overflow-hidden rounded-xl border bg-card', className)}
      style={{
        height: isMeasured && measured.height !== undefined ? measured.height : `calc(100vh - ${resolvedOffset}px)`,
        // Tabs stretches its content with flex-1, which would override the height
        ...(mode === 'tab' && { flex: 'none' }),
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
  isError,
  errorTitle,
  onRetry,
  isEmpty,
  emptyState,
  ...props
}: PageContentPanelProps) {
  const hasActions = Boolean(actions);
  const { body, isMessage } = panelBody(
    { isLoading, loadingContent, isError, errorTitle, onRetry, isEmpty, emptyState },
    content ?? children,
  );

  const resolvedContentClassName = isMessage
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
      <div className={resolvedContentClassName}>{body}</div>
    </div>
  );
}

// Right details region inside PageContent; the same states as the panel, else its content
export function PageContentDetails({
  children,
  className,
  content,
  isLoading,
  loadingContent,
  isError,
  errorTitle,
  onRetry,
  isEmpty,
  emptyState,
  ...props
}: PageContentDetailsProps) {
  const { body, isMessage } = panelBody(
    { isLoading, loadingContent, isError, errorTitle, onRetry, isEmpty, emptyState },
    content ?? children,
  );

  const layoutClass = isMessage
    ? 'flex-1 overflow-auto p-6 min-w-0 flex items-center justify-center'
    : 'flex-1 overflow-auto p-6 min-w-0';

  return (
    <div className={cn(layoutClass, className)} {...props}>
      {body}
    </div>
  );
}
