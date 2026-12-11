import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shadcn/shadcnTabs';
import { cn } from '../../../shadcn/utils';
import type { TextDirection } from './dateParts';

export interface RangePresetOption<TKey extends string> {
  key: TKey;
  label: string;
  // The current range is this preset's
  active: boolean;
  // Outside the picker's bounds
  disabled?: boolean;
}

// The two sides of the quick ranges the user switches between
export type RangePresetSide = 'past' | 'future';

interface RangePresetListProps<TKey extends string> {
  // The past and future quick ranges the user switches between, or one list of a usage's own
  options: Record<RangePresetSide, RangePresetOption<TKey>[]> | RangePresetOption<TKey>[];
  // The side the list opens on
  initialSide: RangePresetSide;
  onPick: (key: TKey) => void;
  direction: TextDirection;
}

const SIDE_LABELS: Record<RangePresetSide, string> = { past: 'Past', future: 'Future' };

// Quick ranges beside a calendar, the one in use marked, on the calendar's left (its right where the locale reads right
// to left); the user switches between ranges looking back and ranges looking ahead
export function RangePresetList<TKey extends string>({
  options,
  initialSide,
  onPick,
  direction,
}: RangePresetListProps<TKey>) {
  const [side, setSide] = useState<RangePresetSide>(initialSide);

  const list = (entries: RangePresetOption<TKey>[]) => (
    <div className="flex flex-col gap-0.5">
      {entries.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.active}
          disabled={option.disabled}
          onClick={() => onPick(option.key)}
          className={cn(
            'rounded-md px-2 py-1.5 text-start text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40',
            option.active
              ? 'bg-primary text-primary-foreground'
              : 'text-foreground hover:bg-accent hover:text-accent-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  // The column takes the calendar's height rather than setting it: the ranges scroll under the Past / Future switch
  return (
    <div dir={direction} className="relative w-44 shrink-0 border-e">
      <div className="absolute inset-0 flex flex-col p-2">
        {Array.isArray(options) ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{list(options)}</div>
        ) : (
          <Tabs
            value={side}
            onValueChange={(next) => setSide(next === 'future' ? 'future' : 'past')}
            dir={direction}
            className="min-h-0 flex-1"
          >
            <TabsList className="h-8 w-full shrink-0">
              {(['past', 'future'] as const).map((entry) => (
                <TabsTrigger key={entry} value={entry} className="flex-1 px-2 text-xs">
                  {SIDE_LABELS[entry]}
                </TabsTrigger>
              ))}
            </TabsList>
            {(['past', 'future'] as const).map((entry) => (
              <TabsContent key={entry} value={entry} className="min-h-0 overflow-y-auto">
                {list(options[entry])}
              </TabsContent>
            ))}
          </Tabs>
        )}
      </div>
    </div>
  );
}

// The side a list opens on: the one holding the preset in use, else past when the range has already ended and future
// when it hasn't, else the component's usual side
export function initialPresetSide<TKey extends string>(
  options: Record<RangePresetSide, RangePresetOption<TKey>[]>,
  rangeEnd: Date | undefined,
  today: Date,
  usual: RangePresetSide,
): RangePresetSide {
  if (options.past.some((option) => option.active)) return 'past';
  if (options.future.some((option) => option.active)) return 'future';
  if (rangeEnd) return rangeEnd < today ? 'past' : 'future';
  return usual;
}
