import type React from 'react';
import { cn } from '../../../shadcn/utils';
import { Skeleton } from '../Skeleton';

// How a filter control presents itself: an applied filter chip, or a context selector naming what a table is about
export type FilterMode = 'filter' | 'context';

// A context selector's trigger: quiet and outlined at the toolbar's height, so it reads as the table's frame rather than
// as a filter narrowing it
export const CONTEXT_ANCHOR_CLASS =
  'inline-flex h-8 items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm whitespace-nowrap shadow-xs outline-none transition-[color,box-shadow,border-color] hover:bg-accent/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-expanded:border-ring disabled:cursor-not-allowed disabled:opacity-50';

// An applied filter chip's trigger at the toolbar's height
export const FILTER_CHIP_CLASS =
  'inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm whitespace-nowrap shadow-xs outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50';

const HELD_CHIP_CLASS =
  'border-primary/40 bg-primary/10 text-primary-ink hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/20';
const EMPTY_CHIP_CLASS = 'border-input bg-transparent hover:bg-accent hover:text-accent-foreground';

// Styles a filter chip: tinted while it holds a value, outlined while it is empty
export const filterChipClass = (held: boolean) => cn(FILTER_CHIP_CLASS, held ? HELD_CHIP_CLASS : EMPTY_CHIP_CLASS);

// A context control's label: the small uppercase caption before what it holds
export const ContextAnchorLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{children}</span>
);

interface ContextAnchorTextProps {
  label?: string;
  value?: React.ReactNode;
  placeholder?: string;
  loading?: boolean;
}

// A context selector's label and value: a small uppercase caption, then the value it holds
export const ContextAnchorText: React.FC<ContextAnchorTextProps> = ({ label, value, placeholder, loading = false }) => (
  <span className="flex min-w-0 items-baseline gap-2">
    {label && <ContextAnchorLabel>{label}</ContextAnchorLabel>}
    {loading ? (
      <Skeleton className="h-3.5 w-20 self-center" />
    ) : (
      <span className={cn('truncate', value ? 'font-medium text-foreground' : 'text-muted-foreground')}>
        {value ?? placeholder}
      </span>
    )}
  </span>
);
