import { ChevronDown, Search, X } from 'lucide-react';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Kbd } from '../../../../shadcn/shadcnKbd/kbd';
import { cn } from '../../../../shadcn/utils';
import { TableShortcutsContext, useTableShortcut } from '../../../utils/tableShortcuts';
import { SingleSelect } from '../../Select';
import type { SearchColumn, SearchState } from '../types';

const ALL_COLUMNS_ID = 'all';

interface DataTableSearchProps {
  columns: SearchColumn[];
  search: SearchState;
  onSearchChange: (search: SearchState) => void;
  searchAll?: boolean;
  className?: string;
}

// A compact search with a column picker that widens while it has the keyboard; "/" jumps into it when its table is the
// one keys go to
export function DataTableSearch({ columns, search, onSearchChange, searchAll, className }: DataTableSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // another table on the page has the keys, so "/" wouldn't reach this search: its hint stays hidden
  const keysElsewhere = useContext(TableShortcutsContext)?.isElsewhere ?? false;
  useTableShortcut({
    combos: ['/'],
    label: 'Search',
    group: 'Table',
    run: () => inputRef.current?.focus(),
  });

  const options = useMemo(() => {
    const cols = columns.map((c) => ({ value: c.id, label: c.label }));
    return searchAll ? [{ value: ALL_COLUMNS_ID, label: 'All' }, ...cols] : cols;
  }, [columns, searchAll]);

  const defaultColumnId = options[0]?.value ?? '';

  // Derive initial column selection from persisted search state or fall back to first option
  const [selectedColumnId, setSelectedColumnId] = useState(() => {
    if (search?.columnId && options.some((o) => o.value === search.columnId)) {
      return search.columnId;
    }
    return defaultColumnId;
  });

  // Follows a search that arrives with the saved state after mount
  useEffect(() => {
    if (search?.columnId && options.some((o) => o.value === search.columnId)) setSelectedColumnId(search.columnId);
  }, [search?.columnId, options]);

  // Reset to first available if selected column no longer exists in options
  useEffect(() => {
    if (!options.some((o) => o.value === selectedColumnId)) {
      setSelectedColumnId(defaultColumnId);
    }
  }, [options, selectedColumnId, defaultColumnId]);

  const selectedLabel = options.find((o) => o.value === selectedColumnId)?.label ?? '';

  // Displayed input value comes from the prop
  const inputValue = search?.columnId === selectedColumnId ? (search?.value ?? '') : '';

  // Clears the search and hands the keyboard back to the page
  function handleClear() {
    onSearchChange(null);
    inputRef.current?.blur();
  }

  // Switches to a different search column
  function handleColumnChange(columnId: string) {
    setSelectedColumnId(columnId);
    if (inputValue) {
      onSearchChange({ columnId, value: inputValue });
    }
    // Defer focus until after Radix closes the popover and restores its own focus
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <div
      className={cn(
        'group/search flex h-8 shrink-0 items-center overflow-hidden rounded-lg border border-input bg-card transition-shadow duration-200',
        'focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/50',
        className,
      )}
    >
      {/* Column selector, as wide as its label */}
      <div className="flex h-full shrink-0">
        <SingleSelect
          value={selectedColumnId}
          onChange={(val) => handleColumnChange(String(val))}
          options={options}
          contentClassName="w-[160px]"
          anchor={() => (
            <button
              type="button"
              className="flex h-full shrink-0 items-center gap-1 border-r border-input px-2.5 text-sm capitalize transition-colors hover:bg-accent/50"
            >
              {selectedLabel}
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </button>
          )}
        />
      </div>

      {/* Search input */}
      {/* The field keeps its own width (wider while typing); a longer column name widens the bar to the left */}
      <div className="flex w-40 items-center px-2 transition-[width] duration-200 group-focus-within/search:w-64">
        <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => {
            const value = e.target.value;
            onSearchChange(value ? { columnId: selectedColumnId, value } : null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') handleClear();
          }}
          placeholder={`Search ${selectedLabel.toLowerCase()}...`}
          aria-keyshortcuts="/"
          className="w-full min-w-0 bg-card text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>

      {inputValue ? (
        <button
          type="button"
          onClick={handleClear}
          className="h-full px-2 transition-colors hover:bg-accent"
          aria-label="Clear search"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      ) : (
        // the one key hint a table shows: "/" jumps here; hidden while the search has the keyboard
        !keysElsewhere && (
          <Kbd aria-hidden className="me-2 group-focus-within/search:hidden">
            /
          </Kbd>
        )
      )}
    </div>
  );
}

DataTableSearch.displayName = 'DataTableSearch';
