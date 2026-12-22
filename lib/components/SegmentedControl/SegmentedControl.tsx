import { cn } from '../../../shadcn/utils';

export interface SegmentedControlOption<TValue extends string> {
  value: TValue;
  label: React.ReactNode;
}

export interface SegmentedControlProps<TValue extends string> {
  value: TValue;
  onChange: (value: TValue) => void;
  options: SegmentedControlOption<TValue>[];
  // Names the choice for assistive technology, e.g. "Detail"
  'aria-label': string;
  size?: 'sm' | 'default';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'px-2.5 py-1 text-xs',
  default: 'px-3 py-1.5 text-sm',
} as const;

// Picks one of a few options shown side by side, the chosen one raised: a view's density, a chart's period, a list's
// layout. Use Tabs when each option has content of its own
export function SegmentedControl<TValue extends string>({
  value,
  onChange,
  options,
  size = 'sm',
  className,
  'aria-label': ariaLabel,
}: SegmentedControlProps<TValue>) {
  return (
    <fieldset
      aria-label={ariaLabel}
      className={cn('inline-flex rounded-lg border border-border bg-muted p-0.5', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
            SIZE_CLASSES[size],
            value === option.value && 'bg-card text-foreground shadow-xs',
          )}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
