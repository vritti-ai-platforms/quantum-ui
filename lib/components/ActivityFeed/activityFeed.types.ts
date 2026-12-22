import type React from 'react';

export const ACTIVITY_FEED_TONES = ['neutral', 'primary', 'success', 'warning', 'destructive', 'info'] as const;
export type ActivityFeedTone = (typeof ACTIVITY_FEED_TONES)[number];
export const ActivityFeedToneValues = {
  NEUTRAL: 'neutral',
  PRIMARY: 'primary',
  SUCCESS: 'success',
  WARNING: 'warning',
  DESTRUCTIVE: 'destructive',
  INFO: 'info',
} as const satisfies Record<string, ActivityFeedTone>;

export const ACTIVITY_FEED_ACTOR_KINDS = ['person', 'app', 'system'] as const;
export type ActivityFeedActorKind = (typeof ACTIVITY_FEED_ACTOR_KINDS)[number];
export const ActivityFeedActorKindValues = {
  PERSON: 'person',
  APP: 'app',
  SYSTEM: 'system',
} as const satisfies Record<string, ActivityFeedActorKind>;

export interface ActivityFeedActor {
  name: string;
  kind: ActivityFeedActorKind;
}

export interface ActivityFeedPlatform {
  label: string;
  title: string;
  icon: React.ReactNode;
  accent?: boolean;
}

export interface ActivityFeedItem {
  id: string;
  actor: ActivityFeedActor;
  message: React.ReactNode;
  details?: React.ReactNode;
  timestamp: string;
  icon: React.ReactNode;
  tone?: ActivityFeedTone;
  platform?: ActivityFeedPlatform;
}
