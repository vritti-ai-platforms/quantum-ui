import { CalendarIcon, ChevronDownIcon, X } from 'lucide-react';
import type React from 'react';
import { forwardRef } from 'react';
import { cn } from '../../../shadcn/utils';
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode, filterChipClass } from '../Select/contextAnchor';

interface DateFilterTriggerProps extends Omit<React.ComponentProps<'button'>, 'value'> {
  mode: FilterMode;
  open: boolean;
  label: string;
  valueText: string | undefined;
  placeholder?: string;
  loading: boolean;
  onClear?: () => void;
}

// Opens a date filter: a chip reading "label: value" or a context selector, with an inline ✕ while it can be cleared
// (clearing without opening the picker), else a chevron
export const DateFilterTrigger = forwardRef<HTMLButtonElement, DateFilterTriggerProps>(
  ({ mode, open, label, valueText, placeholder, loading, onClear, className, ...buttonProps }, ref) => {
    const isContext = mode === 'context';
    return (
      <button
        ref={ref}
        type="button"
        role="combobox"
        aria-expanded={open}
        {...buttonProps}
        className={cn(isContext ? CONTEXT_ANCHOR_CLASS : filterChipClass(valueText !== undefined), className)}
      >
        <CalendarIcon className={cn('size-3.5 shrink-0', isContext ? 'text-muted-foreground' : 'opacity-70')} />
        {isContext ? (
          <ContextAnchorText loading={loading} label={label} value={valueText} placeholder={placeholder} />
        ) : (
          <span className="truncate">{valueText === undefined ? label : `${label}: ${valueText}`}</span>
        )}
        {onClear === undefined ? (
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
        ) : (
          <X
            aria-label={`Clear ${label}`}
            className="size-3.5 shrink-0 opacity-70 hover:opacity-100"
            onClick={(event) => {
              event.stopPropagation();
              onClear();
            }}
          />
        )}
      </button>
    );
  },
);

DateFilterTrigger.displayName = 'DateFilterTrigger';
