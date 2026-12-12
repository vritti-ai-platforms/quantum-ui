import { addMonths, parseISO, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '../../../shadcn/utils';
import { Button } from '../Button';
import { useDateLocale } from '../DateInput/useDateLocale';
import { Tooltip } from '../Tooltip';
import { shiftWindow, type TimelineWindow, windowAround } from './geometry';
import { TimelineLegend, type TimelineLegendItem } from './Timeline';

const ZOOMS = [
  { months: 3, label: '3M' },
  { months: 6, label: '6M' },
  { months: 12, label: '1Y' },
  { months: 36, label: '3Y' },
] as const;

export interface TimelineWindowState {
  window: TimelineWindow;
  today: string;
  setMonths: (months: number) => void;
  earlier: () => void;
  later: () => void;
  goToToday: () => void;
}

// The months a timeline shows and the ways to move them; opens a month before today, a year long by default. The state
// is the same object until the window or today changes, so it can sit in a memoized column
export function useTimelineWindow(today: string, months = 12): TimelineWindowState {
  const [window, setWindow] = useState<TimelineWindow>(() => windowAround(today, months));
  return useMemo(
    () => ({
      window,
      today,
      setMonths: (next: number) => setWindow((current) => ({ ...current, months: next })),
      earlier: () => setWindow((current) => shiftWindow(current, -1)),
      later: () => setWindow((current) => shiftWindow(current, 1)),
      goToToday: () => setWindow((current) => windowAround(today, current.months)),
    }),
    [window, today],
  );
}

export interface TimelineWindowControlsProps {
  state: TimelineWindowState;
  // the timeline's key, behind a Key button at the end of the controls (shown on hover or focus)
  legend?: TimelineLegendItem[];
  // a line under the key on how to read or change the timeline
  legendNote?: string;
  className?: string;
}

// Zoom (3 months to 3 years), earlier / later, the months in view, a way back to today and the timeline's key
export function TimelineWindowControls({ state, legend, legendNote, className }: TimelineWindowControlsProps) {
  const { code, direction } = useDateLocale();
  const monthYear = new Intl.DateTimeFormat(code, { month: 'short', year: 'numeric' });
  const first = startOfMonth(parseISO(state.window.start));
  const last = addMonths(first, state.window.months - 1);
  const [Back, Forward] = direction === 'rtl' ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5" aria-label="Zoom">
        {ZOOMS.map((zoom) => (
          <Button
            key={zoom.months}
            type="button"
            size="xs"
            variant={state.window.months === zoom.months ? 'secondary' : 'ghost'}
            aria-pressed={state.window.months === zoom.months}
            onClick={() => state.setMonths(zoom.months)}
          >
            {zoom.label}
          </Button>
        ))}
      </fieldset>
      <Button type="button" size="icon-sm" variant="outline" aria-label="Earlier" onClick={state.earlier}>
        <Back />
      </Button>
      <span className="min-w-36 text-center text-sm font-medium">
        {monthYear.format(first)} – {monthYear.format(last)}
      </span>
      <Button type="button" size="icon-sm" variant="outline" aria-label="Later" onClick={state.later}>
        <Forward />
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={state.goToToday}>
        Today
      </Button>
      {legend && (
        <Tooltip
          side="bottom"
          align="end"
          className="max-w-72 border bg-popover p-3 text-popover-foreground shadow-raised"
          content={
            <div className="space-y-2">
              <TimelineLegend items={legend} className="flex-col items-start gap-y-1.5 text-foreground" />
              {legendNote && <p className="text-xs text-muted-foreground">{legendNote}</p>}
            </div>
          }
        >
          <Button type="button" size="sm" variant="ghost" startAdornment={<Info className="size-4" />}>
            Key
          </Button>
        </Tooltip>
      )}
    </div>
  );
}

// The same controls laid along a timeline column's group header: the months in view between earlier / later on the
// left, a rule, then zoom, Today and the key on the right
export function TimelineWindowBar({ state, legend, legendNote, className }: TimelineWindowControlsProps) {
  const { code, direction } = useDateLocale();
  const monthYear = new Intl.DateTimeFormat(code, { month: 'short', year: 'numeric' });
  const first = startOfMonth(parseISO(state.window.start));
  const last = addMonths(first, state.window.months - 1);
  const [Back, Forward] = direction === 'rtl' ? [ChevronRight, ChevronLeft] : [ChevronLeft, ChevronRight];
  return (
    <div className={cn('flex min-w-0 flex-1 items-center gap-1', className)}>
      <Button type="button" size="icon-xs" variant="ghost" aria-label="Earlier" onClick={state.earlier}>
        <Back />
      </Button>
      <span className="truncate text-xs font-semibold tracking-wider whitespace-nowrap text-primary-ink uppercase">
        {monthYear.format(first)} – {monthYear.format(last)}
      </span>
      <Button type="button" size="icon-xs" variant="ghost" aria-label="Later" onClick={state.later}>
        <Forward />
      </Button>
      <span aria-hidden className="mx-1 h-px min-w-2 flex-1 bg-primary/50" />
      <fieldset className="m-0 flex min-w-0 shrink-0 rounded-md border border-border bg-card p-px" aria-label="Zoom">
        {ZOOMS.map((zoom) => (
          <Button
            key={zoom.months}
            type="button"
            size="xs"
            variant={state.window.months === zoom.months ? 'secondary' : 'ghost'}
            aria-pressed={state.window.months === zoom.months}
            className="h-5 px-1.5"
            onClick={() => state.setMonths(zoom.months)}
          >
            {zoom.label}
          </Button>
        ))}
      </fieldset>
      <Button type="button" size="xs" variant="outline" className="shrink-0" onClick={state.goToToday}>
        Today
      </Button>
      {legend && (
        <Tooltip
          side="bottom"
          align="end"
          className="max-w-72 border bg-popover p-3 text-popover-foreground shadow-raised"
          content={
            <div className="space-y-2">
              <TimelineLegend items={legend} className="flex-col items-start gap-y-1.5 text-foreground" />
              {legendNote && <p className="text-xs text-muted-foreground">{legendNote}</p>}
            </div>
          }
        >
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Key" className="shrink-0">
            <Info />
          </Button>
        </Tooltip>
      )}
    </div>
  );
}
