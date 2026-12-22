import { tz } from '@date-fns/tz';
import { format, type Locale } from 'date-fns';
import { useReducedMotion } from 'motion/react';
import { useMemo } from 'react';
import { useLocale } from '../../hooks/useLocale';
import { useWorkspaceTimeZone } from '../../hooks/useWorkspaceTimeZone';

export type ActivityFormatter = (date: Date | number, pattern: string) => string;

export const NAVIGATOR_ANIMATION_MS = 220;

const STANDARD_EASING = [0.4, 0, 0.2, 1] as const;

// Returns the time zone a feed reads its days in: the one given, else the workspace's, else the browser's
export function useActivityTimeZone(timeZone?: string): string {
  const workspaceTimeZone = useWorkspaceTimeZone();
  if (timeZone !== undefined) return timeZone;
  if (workspaceTimeZone !== null) return workspaceTimeZone;
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// Returns a formatter that reads dates on the time zone's clock in the user's locale, the same one while neither changes
export function useActivityFormatter(timeZone: string): ActivityFormatter {
  const locale = useLocale();
  return useMemo(() => (date, pattern) => formatOnClock(date, pattern, timeZone, locale), [timeZone, locale]);
}

// Formats a date on the time zone's clock in the locale
function formatOnClock(date: Date | number, pattern: string, timeZone: string, locale: Locale | undefined): string {
  return format(date, pattern, { locale, in: tz(timeZone) });
}

// Returns the transition the navigator's opening and closing use, instant when the user asks for reduced motion
export function useNavigatorTransition() {
  const reduceMotion = useReducedMotion();
  const duration = reduceMotion ? 0 : NAVIGATOR_ANIMATION_MS / 1000;
  return { duration, ease: STANDARD_EASING };
}
