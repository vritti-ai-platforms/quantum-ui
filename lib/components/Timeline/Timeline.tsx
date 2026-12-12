import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import { cn } from '../../../shadcn/utils';
import { useDateLocale } from '../DateInput/useDateLocale';
import { Tooltip } from '../Tooltip';
import {
  dayOffset,
  fitLabel,
  gapsBetween,
  labelStep,
  monthTicks,
  placePeriod,
  type TimelinePeriod,
  type TimelineWindow,
} from './geometry';

// How a period looks; status tones stay soft so their -ink text keeps contrast
export type TimelineTone =
  | 'primary'
  | 'primary-muted'
  | 'primary-soft'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'neutral';

export interface TimelineSegment extends TimelinePeriod {
  id: string;
  label: string;
  // shown instead of the label when the bar is too narrow for it ('#1' for '#1 · preferred'); with neither fitting the
  // bar shows only its icon, and the tooltip carries the full label
  shortLabel?: string;
  tone: TimelineTone;
  // diagonal stripes on top of the tone, so a state never relies on colour alone (blocked, on hold)
  hatched?: boolean;
  icon?: React.ReactNode;
  // what hovering the bar says; the label and the period when omitted
  tooltip?: React.ReactNode;
}

// A day marked across the timeline besides today (an as-of date)
export interface TimelineMarker {
  date: string;
  label: string;
}

const TONE_CLASSES: Record<TimelineTone, string> = {
  primary: 'bg-primary text-primary-foreground border-transparent',
  'primary-muted': 'bg-primary/65 text-primary-foreground border-transparent',
  'primary-soft': 'bg-primary/12 text-primary-ink border-primary/35',
  success: 'bg-success/15 text-success-ink border-success/40',
  warning: 'bg-warning/15 text-warning-ink border-warning/45',
  destructive: 'bg-destructive/10 text-destructive-ink border-destructive/40',
  neutral: 'bg-muted text-foreground border-border',
};

const HATCH =
  'repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in oklch, currentColor 22%, transparent) 6px 9px)';

// The style that places a period: from the inline start (so right-to-left mirrors), fading an open end into the edge
function placementStyle(
  period: TimelinePeriod,
  window: TimelineWindow,
  direction: 'ltr' | 'rtl',
): React.CSSProperties | null {
  const placed = placePeriod(period, window);
  if (!placed) return null;
  const toStart = direction === 'rtl' ? 'left' : 'right';
  const fade =
    placed.openStart && placed.openEnd
      ? `linear-gradient(to ${toStart}, transparent 0, #000 20px, #000 calc(100% - 20px), transparent 100%)`
      : placed.openStart
        ? `linear-gradient(to ${toStart}, transparent 0, #000 20px)`
        : placed.openEnd
          ? `linear-gradient(to ${toStart}, #000 calc(100% - 20px), transparent 100%)`
          : undefined;
  return {
    insetInlineStart: `calc(${placed.offset}% + 1px)`,
    width: `calc(${placed.width}% - 2px)`,
    maskImage: fade,
    WebkitMaskImage: fade,
  };
}

// The words for a period: "1 Jan 2027 – 31 Jan 2027", "From 1 Feb 2027", "Until 31 Dec 2026", "Always"
export function periodText(period: TimelinePeriod, localeCode: string): string {
  const day = new Intl.DateTimeFormat(localeCode, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const show = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));
  if (period.from == null && period.to == null) return 'Always';
  if (period.from == null) return `Until ${show(period.to as string)}`;
  if (period.to == null) return `From ${show(period.from)}`;
  return `${show(period.from)} – ${show(period.to)}`;
}

// A box's width, kept up to date as it resizes (0 until measured)
function useWidth<T extends HTMLElement>(): [(node: T | null) => void, number] {
  const [width, setWidth] = useState(0);
  const observed = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: T | null) => {
    observed.current?.disconnect();
    if (!node) return;
    observed.current = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observed.current.observe(node);
  }, []);
  return [ref, width];
}

let measuringCanvas: HTMLCanvasElement | null = null;

// How wide a text draws in the timeline's 12px type (semibold for bars and year labels), read from the page's font
function textWidth(text: string, weight: 400 | 600): number {
  measuringCanvas ??= document.createElement('canvas');
  const context = measuringCanvas.getContext('2d');
  if (!context) return text.length * 7;
  context.font = `${weight} 12px ${getComputedStyle(document.body).fontFamily}`;
  return context.measureText(text).width;
}

// The month gridlines and the today / marker lines behind a track
function Rules({ window, today, marker }: { window: TimelineWindow; today?: string; marker?: TimelineMarker }) {
  const { code } = useDateLocale();
  const todayAt = today ? dayOffset(today, window) : null;
  const markerAt = marker ? dayOffset(marker.date, window) : null;
  return (
    <>
      {monthTicks(window, code)
        .slice(1)
        .map((tick) => (
          <span
            key={tick.date}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 border-s border-dashed border-border/70"
            style={{ insetInlineStart: `${tick.offset}%` }}
          />
        ))}
      {todayAt != null && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 z-10 border-s-2 border-primary/55"
          style={{ insetInlineStart: `${todayAt}%` }}
        />
      )}
      {markerAt != null && marker?.date !== today && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 z-10 border-s-2 border-dashed border-warning-ink"
          style={{ insetInlineStart: `${markerAt}%` }}
        />
      )}
    </>
  );
}

export interface TimelineAxisProps {
  window: TimelineWindow;
  today?: string;
  marker?: TimelineMarker;
  className?: string;
}

// The month scale for the top of a timeline; fills its box (a table header cell with `meta.flush`)
export function TimelineAxis({ window, today, marker, className }: TimelineAxisProps) {
  const { code } = useDateLocale();
  const [measure, width] = useWidth<HTMLDivElement>();
  // labels skip months when the axis is too narrow for one a month
  const step = width > 0 ? labelStep(width, window.months) : window.months > 12 ? 3 : 1;
  const month = new Intl.DateTimeFormat(code, { month: 'short', timeZone: 'UTC' });
  const monthShortYear = new Intl.DateTimeFormat(code, { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const todayAt = today ? dayOffset(today, window) : null;
  const markerAt = marker && marker.date !== today ? dayOffset(marker.date, window) : null;
  return (
    <div ref={measure} className={cn('absolute inset-0 overflow-hidden', className)}>
      {monthTicks(window, code, step).map((tick, index, ticks) => {
        // a label keeps to its slot (up to the next mark): "Nov 2026", else "Nov 26", else "Nov", else nothing
        const slotPx = width > 0 ? (((ticks[index + 1]?.offset ?? 100) - tick.offset) / 100) * width - 10 : Infinity;
        const day = new Date(`${tick.date}T00:00:00Z`);
        const text = tick.withYear
          ? fitLabel([tick.label, monthShortYear.format(day), month.format(day)], slotPx, (t) => textWidth(t, 600))
          : fitLabel([tick.label], slotPx, (t) => textWidth(t, 400));
        return (
          <span
            key={tick.date}
            className={cn(
              'absolute top-0 bottom-0 flex items-start ps-1.5 pt-2 text-xs font-normal whitespace-nowrap text-muted-foreground',
              index > 0 && 'border-s border-border',
              tick.withYear && 'font-semibold text-foreground',
            )}
            style={{ insetInlineStart: `${tick.offset}%` }}
          >
            {text}
          </span>
        );
      })}
      {todayAt != null && (
        <span
          className="absolute bottom-1 z-10 -translate-x-1/2 rounded-full bg-primary px-1.5 text-xs leading-4 font-semibold text-primary-foreground rtl:translate-x-1/2"
          style={{ insetInlineStart: `${todayAt}%` }}
        >
          {marker && marker.date === today ? `Today · ${marker.label}` : 'Today'}
        </span>
      )}
      {markerAt != null && marker && (
        <span
          className="absolute bottom-1 z-10 -translate-x-1/2 rounded-full bg-warning px-1.5 text-xs leading-4 font-semibold text-foreground rtl:translate-x-1/2"
          style={{ insetInlineStart: `${markerAt}%` }}
        >
          {marker.label}
        </span>
      )}
    </div>
  );
}

export interface TimelineTrackProps {
  window: TimelineWindow;
  segments: TimelineSegment[];
  today?: string;
  marker?: TimelineMarker;
  // names the row for screen readers ("Agro Spice Traders")
  label: string;
  // draws the periods with nothing set as dashed gaps with this label (hover); none drawn when omitted
  gapLabel?: string;
  onSegmentClick?: (segment: TimelineSegment) => void;
  onGapClick?: (gap: TimelinePeriod) => void;
  className?: string;
}

// One row of a timeline: its periods as bars along the window, the gaps between them, and today's line
export function TimelineTrack({
  window,
  segments,
  today,
  marker,
  label,
  gapLabel,
  onSegmentClick,
  onGapClick,
  className,
}: TimelineTrackProps) {
  const { code, direction } = useDateLocale();
  const [measure, width] = useWidth<HTMLDivElement>();
  const gaps = gapLabel ? gapsBetween(segments, window) : [];
  // the room a bar's text has: its width less its padding (and the fade of an open start) and its icon
  const roomIn = (period: TimelinePeriod, padding: number) => {
    const placed = placePeriod(period, window);
    return width > 0 && placed ? (placed.width / 100) * width - 2 - padding : Infinity;
  };
  return (
    <div ref={measure} className={cn('relative h-12', className)}>
      <Rules window={window} today={today} marker={marker} />
      {segments.map((segment) => {
        const style = placementStyle(segment, window, direction);
        if (!style) return null;
        const period = periodText(segment, code);
        // an open start fades in over its first 20px: the label starts after it
        const fadesIn = segment.from == null;
        const iconRoom = segment.icon ? 20 : 0;
        const room = roomIn(segment, (fadesIn ? 32 : 16) + iconRoom);
        const text = fitLabel([segment.label, segment.shortLabel], room, (t) => textWidth(t, 600));
        // a bar too narrow even for its icon shows nothing; the tooltip still names it
        const showsIcon = room + iconRoom >= 14;
        const bar = (
          <button
            type="button"
            disabled={!onSegmentClick}
            onClick={() => onSegmentClick?.(segment)}
            aria-label={`${label}: ${segment.label}, ${period}`}
            className={cn(
              'absolute top-1/2 flex h-8 -translate-y-1/2 items-center gap-1.5 overflow-hidden rounded-md border px-2 text-xs font-semibold whitespace-nowrap transition-shadow',
              '[&_svg]:size-3.5 [&_svg]:shrink-0',
              'enabled:cursor-pointer enabled:hover:ring-2 enabled:hover:ring-ring/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default',
              fadesIn && 'ps-6',
              TONE_CLASSES[segment.tone],
            )}
            style={{ ...style, backgroundImage: segment.hatched ? HATCH : undefined }}
          >
            {showsIcon && segment.icon}
            {text && <span>{text}</span>}
          </button>
        );
        return (
          <Tooltip
            key={segment.id}
            content={
              segment.tooltip ?? (
                <span>
                  <span className="font-semibold">{segment.label}</span> · {period}
                </span>
              )
            }
          >
            {bar}
          </Tooltip>
        );
      })}
      {gaps.map((gap) => {
        const style = placementStyle(gap, window, direction);
        if (!style) return null;
        const gapText = gapLabel ? fitLabel([gapLabel], roomIn(gap, 16), (t) => textWidth(t, 400)) : null;
        return (
          <button
            key={`${gap.from ?? 'start'}-${gap.to ?? 'end'}`}
            type="button"
            disabled={!onGapClick}
            onClick={() => onGapClick?.(gap)}
            aria-label={`${label}: ${gapLabel}, ${periodText(gap, code)}`}
            title={`${gapLabel} · ${periodText(gap, code)}`}
            className={cn(
              'group absolute top-1/2 flex h-8 -translate-y-1/2 items-center justify-center rounded-md border-2 border-dashed border-input text-xs text-muted-foreground',
              'enabled:cursor-pointer enabled:hover:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default',
            )}
            style={style}
          >
            {gapText && (
              <span className="px-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {gapText}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface TimelineLegendItem {
  label: string;
  tone: TimelineTone | 'gap';
  hatched?: boolean;
}

// The key to a timeline's tones
export function TimelineLegend({ items, className }: { items: TimelineLegendItem[]; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)}>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              'h-3 w-5 rounded-sm border',
              item.tone === 'gap' ? 'border-2 border-dashed border-input' : TONE_CLASSES[item.tone],
            )}
            style={{ backgroundImage: item.hatched ? HATCH : undefined }}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}
