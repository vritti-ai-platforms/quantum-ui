import { Cog, LayoutGrid } from 'lucide-react';
import type React from 'react';
import { cn } from '../../../shadcn/utils';
import {
  type ActivityFeedActor,
  ActivityFeedActorKindValues,
  type ActivityFeedItem,
  type ActivityFeedPlatform,
  type ActivityFeedTone,
  ActivityFeedToneValues,
} from './activityFeed.types';
import { type ActivityFeedDensity, ActivityFeedDensityValues } from './useActivityFeedDensity';

export type ActivityRowItem = ActivityFeedItem & { time: string; fullTime: string };

interface ActivityRowProps {
  item: ActivityRowItem;
  density: ActivityFeedDensity;
  isLast: boolean;
}

const TONE_CLASSES: Record<ActivityFeedTone, string> = {
  neutral: 'bg-muted text-muted-foreground border border-border',
  primary: 'bg-primary/10 text-primary-ink',
  success: 'bg-success/15 text-success-ink',
  warning: 'bg-warning/15 text-warning-ink',
  destructive: 'bg-destructive/15 text-destructive-ink',
  info: 'bg-info/15 text-info-ink',
};

const AVATAR_CLASS = 'inline-grid size-5 shrink-0 place-items-center border text-xs font-semibold [&>svg]:size-3';

// Takes the first letters of a name's first two words as its initials
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

// Draws an actor in one size: a person's initials in a circle, an app's mark in a square, the system's cog dashed
const ActorAvatar: React.FC<{ actor: ActivityFeedActor }> = ({ actor }) => {
  if (actor.kind === ActivityFeedActorKindValues.APP) {
    return (
      <span aria-hidden className={cn(AVATAR_CLASS, 'rounded-md border-border bg-card text-foreground')}>
        <LayoutGrid />
      </span>
    );
  }
  if (actor.kind === ActivityFeedActorKindValues.SYSTEM) {
    return (
      <span aria-hidden className={cn(AVATAR_CLASS, 'rounded-full border-dashed border-border text-muted-foreground')}>
        <Cog />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(AVATAR_CLASS, 'rounded-full border-border bg-muted text-muted-foreground')}>
      {initialsOf(actor.name)}
    </span>
  );
};

// Draws the platform an activity came through as one chip, its icon alone in a compact row
const PlatformChip: React.FC<{ platform: ActivityFeedPlatform; iconOnly: boolean }> = ({ platform, iconOnly }) => (
  <span
    title={platform.title}
    className={cn(
      'inline-flex h-4.5 shrink-0 items-center gap-1 rounded-md border text-xs leading-none font-medium [&>svg]:size-3 [&>svg]:shrink-0',
      iconOnly ? 'w-4.5 justify-center' : 'px-1.5',
      platform.accent
        ? 'border-primary/30 bg-primary/10 text-primary-ink'
        : 'border-border bg-muted text-muted-foreground',
    )}
  >
    {platform.icon}
    {iconOnly ? <span className="sr-only">{platform.label}</span> : platform.label}
  </span>
);

// Draws one activity: Detailed with its time, its icon on the day's rail and its details, Compact on one line
export const ActivityRow: React.FC<ActivityRowProps> = ({ item, density, isLast }) => {
  const isCompact = density === ActivityFeedDensityValues.COMPACT;
  const toneClass = TONE_CLASSES[item.tone ?? ActivityFeedToneValues.NEUTRAL];
  const actor = (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <ActorAvatar actor={item.actor} />
      <span className="font-semibold text-foreground">{item.actor.name}</span>
      {item.platform && <PlatformChip platform={item.platform} iconOnly={isCompact} />}
    </span>
  );
  const time = (
    <time
      dateTime={item.timestamp}
      title={item.fullTime}
      className="font-mono text-xs text-muted-foreground tabular-nums"
    >
      {item.time}
    </time>
  );

  if (isCompact) {
    return (
      <li data-timestamp={item.timestamp} className="flex items-center gap-3 py-1.5">
        <span className={cn('grid size-5.5 shrink-0 place-items-center rounded-md [&>svg]:size-3', toneClass)}>
          {item.icon}
        </span>
        <p className="min-w-0 flex-1 truncate text-sm">
          {actor} <span className="text-muted-foreground">{item.message}</span>
        </p>
        {time}
      </li>
    );
  }

  return (
    <li data-timestamp={item.timestamp} className="flex gap-3">
      <span className="w-16 shrink-0 pt-1.5 text-right whitespace-nowrap">{time}</span>
      <span className="flex shrink-0 flex-col items-center">
        <span className={cn('grid size-7.5 place-items-center rounded-lg [&>svg]:size-3.5', toneClass)}>
          {item.icon}
        </span>
        {!isLast && <span aria-hidden className="w-px flex-1 bg-border" />}
      </span>
      <div className={cn('min-w-0 flex-1 pt-1', !isLast && 'pb-5')}>
        <p className="text-sm leading-5 break-words">
          {actor} <span className="text-muted-foreground">{item.message}</span>
        </p>
        {item.details && <div className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.details}</div>}
      </div>
    </li>
  );
};
