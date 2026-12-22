import { addDays, format } from 'date-fns';
import type React from 'react';
import { useCallback, useRef } from 'react';
import { cn } from '../../../shadcn/utils';
import { relativeDayLabel, toIsoDay } from '../DateInput/dateParts';
import { workspaceToday } from '../DateInput/rangePresets';
import { useDateLocale } from '../DateInput/useDateLocale';

// Quick picks beneath a calendar — UI only; picking one emits that day's YYYY-MM-DD like any other day
export const RELATIVE_DAYS = [
  { key: 'yesterday', label: 'Yesterday', offset: -1 },
  { key: 'today', label: 'Today', offset: 0 },
  { key: 'tomorrow', label: 'Tomorrow', offset: 1 },
] as const;

export type RelativeDay = (typeof RELATIVE_DAYS)[number];

// The day a quick pick stands for right now, from the workspace's today
const relativeDate = (day: RelativeDay) => addDays(workspaceToday(), day.offset);

// The YYYY-MM-DD a quick pick stands for right now, from the workspace's today
export function resolveRelative(day: RelativeDay): string {
  return toIsoDay(relativeDate(day));
}

// The quick pick a saved preset names, if it is one
export function relativeDayByKey(key: unknown): RelativeDay | undefined {
  return RELATIVE_DAYS.find((day) => day.key === key);
}

// The quick pick a YYYY-MM-DD value falls on, if it is yesterday, today or tomorrow
export function relativeDayOf(value: unknown): RelativeDay | undefined {
  return RELATIVE_DAYS.find((day) => resolveRelative(day) === value);
}

interface RelativeDayStripProps {
  // Names the group for assistive tech, e.g. the field's label
  label: string;
  // The selected YYYY-MM-DD, which marks its quick pick as active
  value?: string;
  // The day's YYYY-MM-DD and which quick pick it was, for a filter that saves it to roll over
  onPick: (iso: string, day: RelativeDay) => void;
  // Days that cannot be picked, e.g. outside a picker's min/max
  isDisabled?: (date: Date) => boolean;
}

// Yesterday / Today / Tomorrow beneath a calendar in the app's language, each with its date; arrow keys move between them
// like a radio group
export const RelativeDayStrip: React.FC<RelativeDayStripProps> = ({ label, value, onPick, isDisabled }) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const { code, locale, direction } = useDateLocale();
  const formatOptions = locale ? { locale } : undefined;
  const relative = relativeDayOf(value);
  // Only one option takes the tab stop: the active one, else today
  const tabStop = relative?.key ?? 'today';

  // ArrowRight moves to the next option, or the previous where the strip reads right to left
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const options = Array.from(
        stripRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)') ?? [],
      );
      const current = options.indexOf(document.activeElement as HTMLButtonElement);
      const forward = e.key === 'ArrowRight' ? 1 : -1;
      const step = direction === 'rtl' ? -forward : forward;
      options[(current + step + options.length) % options.length]?.focus();
    },
    [direction],
  );

  return (
    <div
      ref={stripRef}
      role="radiogroup"
      dir={direction}
      aria-label={`${label} — relative day`}
      onKeyDown={handleKeyDown}
      className="grid grid-cols-3 border-t bg-muted/30"
    >
      {RELATIVE_DAYS.map((day, index) => {
        const date = relativeDate(day);
        const iso = toIsoDay(date);
        const isActive = relative?.key === day.key;
        const disabled = isDisabled?.(date) ?? false;
        return (
          // biome-ignore lint/a11y/useSemanticElements: roving radio buttons styled as a segmented control
          <button
            key={day.key}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            tabIndex={day.key === tabStop ? 0 : -1}
            onClick={() => onPick(iso, day)}
            className={cn(
              'flex flex-col items-center gap-0.5 px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-40',
              index > 0 && 'border-l',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            <span className="font-medium">{relativeDayLabel(day.offset, code)}</span>
            <span
              className={cn('text-xs tabular-nums', isActive ? 'text-primary-foreground/80' : 'text-muted-foreground')}
            >
              {format(date, 'd MMM', formatOptions)}
            </span>
          </button>
        );
      })}
    </div>
  );
};
