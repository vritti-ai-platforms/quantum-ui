import { Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { cn } from '../../../shadcn/utils';
import { pluralize } from '../../utils/pluralize';
import { Badge } from '../Badge';
import { StringCell } from '../DataTable/cells/cells';

export type IssueSeverity = 'critical' | 'warning' | 'info';

export interface Issue {
  // Unique among the indicator's issues
  id: string;
  // What is wrong, in a few words
  title: string;
  // Why it matters or what to do about it
  detail?: string;
  // Defaults to warning; the most severe issue colours the indicator
  severity?: IssueSeverity;
  // Issues sharing a group are listed under it, in the order the groups first appear
  group?: string;
  // Shown beside the title, such as the document the issue was found on
  meta?: React.ReactNode;
  // Makes the issue a button, such as opening its document
  onSelect?: () => void;
}

export interface IssuesIndicatorProps {
  issues: Issue[];
  // Heads the list, such as the row's item name
  title?: string;
  // Under the title, such as how many issues block payment
  summary?: string;
  // What an issue-free row shows: nothing, or a table cell's empty dash
  whenEmpty?: 'nothing' | 'dash';
  className?: string;
}

const SEVERITY_ORDER: IssueSeverity[] = ['critical', 'warning', 'info'];

// How long the list stays open after the pointer leaves the badge or the list, so it can cross the gap between them
const CLOSE_DELAY_MS = 150;

const SEVERITY_STYLE: Record<
  IssueSeverity,
  { variant: 'destructive' | 'warning' | 'secondary'; icon: typeof TriangleAlert; text: string }
> = {
  critical: { variant: 'destructive', icon: OctagonAlert, text: 'text-destructive' },
  warning: { variant: 'warning', icon: TriangleAlert, text: 'text-warning-ink' },
  info: { variant: 'secondary', icon: Info, text: 'text-muted-foreground' },
};

// The most severe of the issues' severities
function severityOf(issues: Issue[]): IssueSeverity {
  const present = new Set(issues.map((issue) => issue.severity ?? 'warning'));
  return SEVERITY_ORDER.find((severity) => present.has(severity)) ?? 'info';
}

// The issues under their groups, ungrouped ones first, each group in the order it first appears
function groupsOf(issues: Issue[]): { label: string | null; issues: Issue[] }[] {
  const groups = new Map<string | null, Issue[]>();
  for (const issue of issues) {
    const label = issue.group ?? null;
    groups.set(label, [...(groups.get(label) ?? []), issue]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === null ? -1 : b === null ? 1 : 0))
    .map(([label, ofGroup]) => ({ label, issues: ofGroup }));
}

const IssueRow: React.FC<{ issue: Issue }> = ({ issue }) => {
  const style = SEVERITY_STYLE[issue.severity ?? 'warning'];
  const Icon = style.icon;
  const body = (
    <>
      <Icon className={cn('mt-0.5 size-4 shrink-0', style.text)} aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start justify-between gap-3">
          <span className="font-medium text-foreground text-sm">{issue.title}</span>
          {issue.meta && <span className="flex shrink-0 items-center gap-1.5">{issue.meta}</span>}
        </span>
        {issue.detail && <span className="text-muted-foreground text-xs">{issue.detail}</span>}
      </span>
    </>
  );
  const rowClass = 'flex w-full items-start gap-2 px-3 py-2 text-left';
  return issue.onSelect ? (
    <button
      type="button"
      className={cn(rowClass, 'outline-none hover:bg-accent focus-visible:bg-accent')}
      onClick={issue.onSelect}
    >
      {body}
    </button>
  ) : (
    <div className={rowClass}>{body}</div>
  );
};

// Opens on mouse hover and on keyboard focus, stays open while the pointer is over the badge or the list, and closes a
// moment after it leaves both; a tap or click opens it and never closes it
function useHoverOpen() {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  const onPointerEnter = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') show();
  };
  const onPointerLeave = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') hideSoon();
  };
  return { open, setOpen, show, onPointerEnter, onPointerLeave };
}

// A row's issues behind one count, coloured by the most severe; hovering it lists each issue with what to do about it,
// grouped when the issues name groups, an issue with an action opening what it points at
export const IssuesIndicator: React.FC<IssuesIndicatorProps> = ({
  issues,
  title,
  summary,
  whenEmpty = 'nothing',
  className,
}) => {
  const hover = useHoverOpen();
  if (issues.length === 0) return whenEmpty === 'dash' ? <StringCell value={null} /> : null;
  const style = SEVERITY_STYLE[severityOf(issues)];
  const Icon = style.icon;
  const count = pluralize('issue', issues.length, true);

  return (
    <Popover open={hover.open} onOpenChange={hover.setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={title ? `${count} on ${title}` : count}
          onPointerEnter={hover.onPointerEnter}
          onPointerLeave={hover.onPointerLeave}
          onFocus={hover.show}
          onClick={(event) => {
            event.preventDefault();
            hover.show();
          }}
          className={cn(
            'inline-flex shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            className,
          )}
        >
          <Badge variant={style.variant}>
            <Icon />
            {issues.length}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-96 p-0"
        onPointerEnter={hover.onPointerEnter}
        onPointerLeave={hover.onPointerLeave}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {(title || summary) && (
          <div className="flex flex-col gap-0.5 border-b px-3 py-2">
            {title && <span className="font-medium text-sm">{title}</span>}
            {summary && <span className="text-muted-foreground text-xs">{summary}</span>}
          </div>
        )}
        <div className="flex max-h-96 flex-col overflow-y-auto py-1">
          {groupsOf(issues).map((group) => (
            <div key={group.label ?? ''} className="flex flex-col">
              {group.label && (
                <span className="px-3 pt-2 pb-1 font-medium text-muted-foreground text-xs">{group.label}</span>
              )}
              {group.issues.map((issue) => (
                <IssueRow key={issue.id} issue={issue} />
              ))}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

IssuesIndicator.displayName = 'IssuesIndicator';
