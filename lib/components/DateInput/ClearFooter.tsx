import type React from 'react';

export interface ClearAction {
  label: string;
  // Nothing to clear
  disabled: boolean;
  onClear: () => void;
}

interface ClearFooterProps {
  actions: ClearAction[];
}

// Clear actions beneath a picker's calendar, as a clearable Select has beneath its options; renders nothing without any
export const ClearFooter: React.FC<ClearFooterProps> = ({ actions }) =>
  actions.length === 0 ? null : (
    <div data-slot="date-picker-clear" className="flex items-center justify-end gap-4 border-t px-3 py-1.5">
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          disabled={action.disabled}
          className="text-xs font-medium text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          onClick={action.onClear}
        >
          {action.label}
        </button>
      ))}
    </div>
  );

interface RangeClearOptions {
  fromClearable: boolean;
  toClearable: boolean;
  hasFrom: boolean;
  hasTo: boolean;
  clearFrom: () => void;
  clearTo: () => void;
  clearAll: () => void;
}

// A range picker's clears: each end where that end may be cleared, and both at once where both may
export function rangeClearActions(options: RangeClearOptions): ClearAction[] {
  const { fromClearable, toClearable, hasFrom, hasTo } = options;
  return [
    ...(fromClearable ? [{ label: 'Clear start', disabled: !hasFrom, onClear: options.clearFrom }] : []),
    ...(toClearable ? [{ label: 'Clear end', disabled: !hasTo, onClear: options.clearTo }] : []),
    ...(fromClearable && toClearable
      ? [{ label: 'Clear all', disabled: !hasFrom && !hasTo, onClear: options.clearAll }]
      : []),
  ];
}
