import type React from 'react';
import { cn } from '../../../shadcn/utils';

const GHOST_LINES = ['w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-1/4'];

interface ActivityFeedEmptyProps {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}

// Draws an empty feed as faint ghost rows fading out under the message, so it reads as this feed with nothing in it
export const ActivityFeedEmpty: React.FC<ActivityFeedEmptyProps> = ({ icon, title, description, className }) => {
  return (
    <div className={cn('relative h-full min-h-0 overflow-hidden', className)}>
      <ol aria-hidden className="flex flex-col px-1 pt-2">
        {GHOST_LINES.map((width, row) => (
          <li key={width} className="flex gap-3">
            <span className="flex w-14 shrink-0 justify-end pt-2">
              <span className="h-2.5 w-9 rounded-full bg-muted" />
            </span>
            <span className="flex shrink-0 flex-col items-center">
              <span className="size-7.5 rounded-lg border border-dashed border-border bg-card" />
              {row < GHOST_LINES.length - 1 && <span className="w-px flex-1 border-l border-dashed border-border" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-2 pt-2 pb-6">
              <span className={cn('h-3 rounded-full bg-muted', width)} />
              {row % 2 === 0 && <span className="h-2.5 w-1/5 rounded-full bg-muted/70" />}
            </span>
          </li>
        ))}
      </ol>
      <div className="absolute inset-0 bg-linear-to-b from-background/40 via-background/85 to-background" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="grid size-12 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-xs [&>svg]:size-5">
          {icon}
        </div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
};
