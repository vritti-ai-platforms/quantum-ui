import type { Day } from 'date-fns';
import { useMemo } from 'react';
import { useLocale } from '../../hooks/useLocale';
import { getLocale } from '../../utils/locale';
import { dateSegmentLayout, safeLocaleCode, textDirection, timeSegmentLayout } from './dateParts';
import { appWeekStartsOn } from './rangePresets';

// The app locale for dates: its tag, its date-fns locale (calendar and formatting), which way it writes and how it writes a
// date and a time
export function useDateLocale() {
  const locale = useLocale();
  const code = safeLocaleCode(getLocale());
  const date = useMemo(() => dateSegmentLayout(code), [code]);
  const time = useMemo(() => timeSegmentLayout(code), [code]);
  // The locale's first day of the week (Sunday en-US, Monday de, Saturday ar), known at once — the same day a view uses
  // to move a saved "this week" on
  const weekStartsOn: Day = appWeekStartsOn();
  return { code, locale, direction: textDirection(code), weekStartsOn, date, time };
}
