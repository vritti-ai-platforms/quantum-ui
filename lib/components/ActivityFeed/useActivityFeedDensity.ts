import { useCallback, useState } from 'react';

export const ACTIVITY_FEED_DENSITIES = ['compact', 'detailed'] as const;
export type ActivityFeedDensity = (typeof ACTIVITY_FEED_DENSITIES)[number];
export const ActivityFeedDensityValues = {
  COMPACT: 'compact',
  DETAILED: 'detailed',
} as const satisfies Record<string, ActivityFeedDensity>;

const STORAGE_KEY_PREFIX = 'vritti:activity-density:';

// Returns whether a stored value is one of the densities
function isDensity(value: string | null): value is ActivityFeedDensity {
  return value !== null && (ACTIVITY_FEED_DENSITIES as readonly string[]).includes(value);
}

// Reads a feed's density from this browser, Detailed when none is kept
export function storedActivityDensity(slug: string): ActivityFeedDensity {
  const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}${slug}`);
  return isDensity(stored) ? stored : ActivityFeedDensityValues.DETAILED;
}

// Holds a feed's Compact or Detailed as a preference of this browser, kept per feed and Detailed until changed
export function useActivityFeedDensity(slug: string) {
  const [held, setHeld] = useState(() => ({ slug, density: storedActivityDensity(slug) }));
  const density = held.slug === slug ? held.density : storedActivityDensity(slug);

  // Switches the feed's density and keeps it in this browser
  const setDensity = useCallback(
    (next: ActivityFeedDensity) => {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${slug}`, next);
      setHeld({ slug, density: next });
    },
    [slug],
  );

  return { density, setDensity };
}
