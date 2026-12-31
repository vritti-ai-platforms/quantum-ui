import { useMutation } from '@tanstack/react-query';
import { type Column, flexRender } from '@tanstack/react-table';
import { ArrowDownToLine, ArrowUpFromLine, Funnel, TableProperties } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shadcn/shadcnTable';
import { cn } from '../../../shadcn/utils';
import { useDialog } from '../../hooks/useDialog';
import { useMeasuredHeight } from '../../hooks/useMeasuredHeight';
import type { FilterCondition } from '../../types/conditions';
import { EMPTY_TABLE_STATE } from '../../types/table-state';
import { axios } from '../../utils/axios';
import { bindFilters, boundFilterNames, unclearableFilterNames } from '../../utils/bindFilters';
import { focusablesIn } from '../../utils/focusNavigation';
import { TableShortcutsContext, useTableKeyboard } from '../../utils/tableShortcuts';
import { Button } from '../Button';
import { DropdownMenu } from '../DropdownMenu';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';
import { Skeleton } from '../Skeleton';
import { DataTableColumnHeader } from './components/DataTableColumnHeader';
import { DataTableEmpty } from './components/DataTableEmpty';
import { DataTableFilters } from './components/DataTableFilters';
import { DataTableImportDialog } from './components/DataTableImportDialog';
import { DataTableKeyboard } from './components/DataTableKeyboard';
import { DataTableLoadFailed, DataTableRefreshFailed } from './components/DataTableLoadStates';
import { DataTablePagination } from './components/DataTablePagination';
import { RowReorderArea, SortableTableRow } from './components/DataTableRowReorder';
import { DataTableSearch } from './components/DataTableSearch';
import { DataTableSelectionBar } from './components/DataTableSelectionBar';
import { DataTableViewMenu } from './components/DataTableViewMenu';
import { dataTableModeHeight, hidesSinglePagePagination, isMeasuredMode } from './modes';
import { movedToContext } from './movedToContext';
import { RowShortcutsContext, type RowShortcutTarget } from './rowShortcuts';
import { useDataTableStore } from './store/store';
import type { DataTableProps, DensityType, SearchState } from './types';
import { downloadBlob } from './utils';

const densityClasses: Record<DensityType, string> = {
  compact: 'py-1 px-2 text-xs',
  normal: 'py-2 px-3 text-sm',
  comfortable: 'py-4 px-3 text-sm',
};

const NO_FILTERS: FilterCondition[] = [];

// How much of the width the fixed columns leave a column, or the columns in its group, take: 0 for a fixed width
function growWeight<TData>(column: Column<TData, unknown>): number {
  return column.getLeafColumns().reduce((total, leaf) => {
    const grow = leaf.columnDef.meta?.grow;
    return total + (grow === true ? 1 : typeof grow === 'number' && grow > 0 ? grow : 0);
  }, 0);
}

// Whether a column, or a column in its group, takes the width the others leave instead of a fixed width
function grows<TData>(column: Column<TData, unknown>): boolean {
  return growWeight(column) > 0;
}

// Where a column sits in its column group, by the group's visible columns; an ungrouped column is in none
function groupEdges<TData>(column: Column<TData, unknown>): { inGroup: boolean; isFirst: boolean; isLast: boolean } {
  const leaves = column.parent?.getLeafColumns().filter((leaf) => leaf.getIsVisible()) ?? [];
  if (leaves.length === 0) return { inGroup: false, isFirst: false, isLast: false };
  return { inGroup: true, isFirst: leaves[0].id === column.id, isLast: leaves[leaves.length - 1].id === column.id };
}

// The highlighted row's ring, drawn on its cells (top and bottom on each, the sides on the first and last) so the sticky
// actions cell, which covers the row, carries it too
function activeRowRing(isFirst: boolean, isLast: boolean): string {
  if (isFirst && isLast) return 'group-data-[active=true]:inset-ring-2 group-data-[active=true]:inset-ring-ring';
  if (isFirst)
    return 'group-data-[active=true]:shadow-[inset_2px_0_0_var(--color-ring),inset_0_2px_0_var(--color-ring),inset_0_-2px_0_var(--color-ring)]';
  if (isLast)
    return 'group-data-[active=true]:shadow-[inset_-2px_0_0_var(--color-ring),inset_0_2px_0_var(--color-ring),inset_0_-2px_0_var(--color-ring)]';
  return 'group-data-[active=true]:shadow-[inset_0_2px_0_var(--color-ring),inset_0_-2px_0_var(--color-ring)]';
}

// A group's label set in a rule whose ends drop onto the first and last columns it spans: ┌── QUANTITY ──┐. A group with
// controls (meta.groupControls) has them on the rule instead, in a taller row
function GroupBracket({ children, controls }: { children: React.ReactNode; controls?: boolean }) {
  if (controls) {
    return (
      <div className="flex min-w-0 items-center gap-1.5 px-2">
        <span aria-hidden className="h-4 w-2 shrink-0 self-end rounded-tl-sm border-t border-l border-primary/50" />
        {children}
        <span aria-hidden className="h-4 w-2 shrink-0 self-end rounded-tr-sm border-t border-r border-primary/50" />
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-end gap-2 px-2">
      <span aria-hidden className="h-2 min-w-1 flex-1 rounded-tl-sm border-t border-l border-primary/50" />
      <span className="min-w-0 truncate pb-0.5 text-xs leading-none font-semibold tracking-wider text-primary-ink uppercase">
        {children}
      </span>
      <span aria-hidden className="h-2 min-w-1 flex-1 rounded-tr-sm border-t border-r border-primary/50" />
    </div>
  );
}

// Builds "No results match your search, your filters and this view." from the active flags
function buildNoResultsDescription(flags: {
  hasActiveSearch: boolean;
  hasActiveFilters: boolean;
  hasActiveContext: boolean;
  hasActiveView: boolean;
}): string {
  const parts: string[] = [];
  if (flags.hasActiveSearch) parts.push('your search');
  if (flags.hasActiveContext) parts.push('the context');
  if (flags.hasActiveFilters) parts.push('your filters');
  if (flags.hasActiveView) parts.push('this view');
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `No results match ${joined}.`;
}

// Renders a full-featured data table from a raw TanStack Table instance
export function DataTable<TData>({
  table: instance,
  searchConfig,
  selectActions,
  emptyStateConfig,
  toolbarActions,
  filters,
  contextBar,
  className,
  enableViews = true,
  importExport,
  mode = 'page',
  bottomGap = 24,
  onRowClick,
  selectedRowId,
  permission,
  rowReorder,
}: DataTableProps<TData>) {
  const { table, isLoading: isLoadingProp, isFetching, isSyncing, isError, error, refetch, selection } = instance;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const filtersPanelRef = useRef<HTMLDivElement>(null);
  const contextBarRef = useRef<HTMLDivElement>(null);
  // the filter panel was opened from the keyboard, so the keyboard moves into it once it's there
  const focusFiltersOnOpen = useRef(false);
  // Keys go to the table in use: its root tells which that is
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const keyboard = useTableKeyboard(root);
  // The row the arrow keys highlight, and what each row's actions offer the keyboard
  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const rowTargets = useRef(new Map<string, () => RowShortcutTarget | null>()).current;
  const registerRow = useCallback(
    (rowId: string, target: (() => RowShortcutTarget | null) | null) => {
      if (target) rowTargets.set(rowId, target);
      else rowTargets.delete(rowId);
    },
    [rowTargets],
  );
  const pageIndex = table.getState().pagination?.pageIndex ?? 0;
  // Another page starts with no row highlighted
  useEffect(() => {
    void pageIndex;
    setActiveRowId(null);
  }, [pageIndex]);
  // A filter panel opened from the keyboard takes the keyboard on its first filter
  useEffect(() => {
    if (!filtersOpen || !focusFiltersOnOpen.current) return;
    focusFiltersOnOpen.current = false;
    const frame = requestAnimationFrame(() => {
      const panel = filtersPanelRef.current;
      if (panel) focusablesIn(panel)[0]?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [filtersOpen]);
  // Esc in the open filter panel (no picker open in it) closes it back onto the filter button
  useEffect(() => {
    const panel = filtersPanelRef.current;
    if (!filtersOpen || !panel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setFiltersOpen(false);
      filterButtonRef.current?.focus();
    };
    panel.addEventListener('keydown', onKeyDown);
    return () => panel.removeEventListener('keydown', onKeyDown);
  }, [filtersOpen]);
  // F opens the filter panel on its first filter, or closes it back onto the filter button
  const toggleFiltersFromKeyboard = useCallback(() => {
    if (filtersOpen) {
      setFiltersOpen(false);
      filterButtonRef.current?.focus();
      return;
    }
    focusFiltersOnOpen.current = true;
    setFiltersOpen(true);
  }, [filtersOpen]);
  // C opens the first context control; Tab then moves to the others
  const openContext = useCallback(() => {
    const bar = contextBarRef.current;
    const first = bar ? focusablesIn(bar)[0] : undefined;
    first?.focus();
    first?.click();
  }, []);
  // The highlighted row stays in view as the keys move it
  useEffect(() => {
    if (!activeRowId || !root) return;
    root.querySelector(`[data-row-id="${CSS.escape(activeRowId)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [activeRowId, root]);
  // stepper mode ends the table box bottomGap above the window's bottom, however tall what sits above it is
  const measuredBox = useMeasuredHeight<HTMLDivElement>({ enabled: isMeasuredMode(mode), bottomGap });
  const importDialog = useDialog();

  // Header and body are separate scroll regions so the vertical scrollbar starts BELOW the header
  // (only the body scrolls vertically). Horizontal scroll lives on the body; we mirror its scrollLeft
  // onto the header so both table-fixed layouts stay pixel-aligned without a shared scroll context.
  const headerScrollRef = useRef<HTMLDivElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const syncHeaderScroll = () => {
    if (headerScrollRef.current && bodyScrollRef.current) {
      headerScrollRef.current.scrollLeft = bodyScrollRef.current.scrollLeft;
    }
  };
  // The header scrolls on its own when a title it clips takes focus (a click, a Tab); the body follows it
  const syncBodyScroll = () => {
    if (headerScrollRef.current && bodyScrollRef.current) {
      bodyScrollRef.current.scrollLeft = headerScrollRef.current.scrollLeft;
    }
  };

  // Table-level + import/export gates — ALLOW when no code or no provider is mounted
  const tableGate = usePermission(permission);
  const importGate = usePermission(importExport?.importPermission);
  const exportGate = usePermission(importExport?.exportPermission);

  // Puts the body rows in a drag area when they can be reordered
  const withRowReorder = (rows: React.ReactNode) =>
    rowReorder ? (
      <RowReorderArea rows={table.getRowModel().rows} reorder={rowReorder}>
        {rows}
      </RowReorderArea>
    ) : (
      rows
    );

  const meta = table.options.meta;
  const slug = meta?.slug;
  const panelFilters = useDataTableStore((s) => (slug ? s.tables[slug]?.activeState?.filters.panel : undefined));
  const contextFilters = useDataTableStore((s) => (slug ? s.tables[slug]?.activeState?.filters.context : undefined));
  const appliedFilterCount = panelFilters?.length ?? 0;
  const activeViewId = useDataTableStore((s) => (slug ? (s.tables[slug]?.activeViewId ?? null) : null));
  const hasRows = table.getRowModel().rows.length > 0;
  // Rows fetched before the page's defaults were filled never show: the skeleton stays until that refetch lands. A
  // change to a table showing nothing loads like a first fetch, so its "no results" doesn't stand in for the answer.
  const isLoading = isLoadingProp || !!meta?.isAwaitingDefaults || (isSyncing && !hasRows && !isError);
  const loadViewState = useDataTableStore((s) => s.loadViewState);
  const density = meta?.density ?? 'normal';
  // Leaf columns, so a grouped header's columns each get a skeleton cell and hidden ones get none
  const columnCount = table.getVisibleLeafColumns().length;
  // Each visible column's own width for both tables: a fixed-layout table otherwise sizes its columns from its first row,
  // which under grouped headers is the group row and splits a group's width evenly across the columns it spans
  // A growing column's width is its weight's share of 100%: the fixed columns keep their sizes and the growing ones split
  // what is left by weight
  const totalGrowWeight = table.getVisibleLeafColumns().reduce((total, column) => total + growWeight(column), 0);
  const columnWidths = (
    <colgroup>
      {table.getVisibleLeafColumns().map((column) => (
        <col
          key={column.id}
          style={{
            width:
              column.id === 'actions'
                ? 70
                : grows(column)
                  ? `${(growWeight(column) / totalGrowWeight) * 100}%`
                  : column.getSize(),
          }}
        />
      ))}
    </colgroup>
  );
  const visibilityEnabled = table.options.enableHiding !== false;
  // Import/Export respect their gates: hidden when not granted, disabled (with lock) when locked
  const showImport = !!importExport?.importEndpoint && importGate.granted;
  const showExport = !!importExport?.exportEndpoint && exportGate.granted;
  const showToolbar =
    searchConfig ||
    visibilityEnabled ||
    toolbarActions ||
    filters ||
    contextBar ||
    (enableViews && slug) ||
    showImport ||
    showExport;

  // Named context controls are filters kept in filters.context; one with a default, or marked clearable={false}, can't be
  // cleared
  const setContext = meta?.setContext;
  const defaultContext = meta?.defaultContext ?? NO_FILTERS;
  const requiredContext = useMemo(
    () => unclearableFilterNames(contextBar, new Set(defaultContext.map((c) => c.field))),
    [contextBar, defaultContext],
  );
  // A filter saved while its control was in the panel follows the control to the context bar; a value the context already
  // holds stays
  const setFilter = meta?.setFilter;
  const isStateLoaded = !!meta?.isLoaded;
  useEffect(() => {
    if (!isStateLoaded || !setContext || !setFilter || !panelFilters?.length) return;
    const contextNames = boundFilterNames(contextBar, { keepControlled: true });
    for (const condition of movedToContext(panelFilters, contextNames, boundFilterNames(filters))) {
      if (!contextFilters?.some(({ field }) => field === condition.field)) setContext(condition.field, condition);
      setFilter(condition.field, null);
    }
  }, [isStateLoaded, setContext, setFilter, panelFilters, contextFilters, contextBar, filters]);
  // The context picks the user can clear, which narrow the rows as filters do
  const clearableContext = useMemo(
    () => (contextFilters ?? NO_FILTERS).filter((condition) => !requiredContext.has(condition.field)),
    [contextFilters, requiredContext],
  );

  const search = meta?.search ?? null;
  const hasActiveView = !!activeViewId;
  // Without a view, "active" = anything present. With a view, "active" = diverged from the view's saved state.
  const hasActiveFilters = hasActiveView ? !!meta?.isFiltersDirty : appliedFilterCount > 0;
  const hasActiveSearch = hasActiveView ? !!meta?.isSearchDirty : !!(search?.value && search.value.trim() !== '');
  const hasActiveContext = clearableContext.length > 0;
  const isFiltered = hasActiveSearch || hasActiveFilters || hasActiveContext || hasActiveView;
  // Reset baselines: clear actions revert to the view's saved values, or to empty when no view is active.
  const filtersBaseline = meta?.activeViewState?.filters.panel ?? NO_FILTERS;
  const searchBaseline = meta?.activeViewState?.search ?? null;
  const onSearchChange = (s: SearchState) => meta?.setSearch?.(s);

  // Across pages: ticks are kept by row id
  const selectedCount = selection.count;

  const boundContextBar =
    contextBar && setContext
      ? bindFilters(contextBar, {
          conditions: contextFilters ?? NO_FILTERS,
          onChange: setContext,
          keepControlled: true,
          required: requiredContext,
          // After a failed first load the controls show what the table holds rather than waiting on a load that ended
          loading: !meta?.isLoaded && !isError,
        })
      : contextBar;

  // Auto-close filters when rows are selected
  useEffect(() => {
    if (selectedCount > 0) setFiltersOpen(false);
  }, [selectedCount]);

  const exportMutation = useMutation({
    mutationFn: async (format: string) => {
      if (!importExport?.exportEndpoint) return;
      const response = await axios.get(`${importExport.exportEndpoint}/${format}`, {
        responseType: 'blob',
        showSuccessToast: false,
      });
      downloadBlob(response.data, `${importExport.filename}.${format}`);
    },
  });

  // render = role: the role doesn't grant this table's feature, so it doesn't exist for this user
  if (!tableGate.granted) {
    return null;
  }

  // Locked keeps the table shell but shows a lock empty-state and disables filters instead of data
  const locked = tableGate.locked;

  // What the table shows when it has no rows to show: a lock, a failed load, no matches for the filters, or nothing yet
  function renderNoRows() {
    if (locked) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <PermissionLockIcon reason={tableGate.reason} className="size-6" />
          <p className="text-sm text-muted-foreground">{lockedTip(tableGate)}</p>
        </div>
      );
    }
    if (isError) {
      return <DataTableLoadFailed plural={meta?.plural ?? 'rows'} error={error} refetch={refetch} />;
    }
    if (isFiltered) {
      return (
        <DataTableEmpty
          icon={emptyStateConfig?.icon}
          title="No results found"
          description={buildNoResultsDescription({
            hasActiveSearch,
            hasActiveFilters,
            hasActiveContext,
            hasActiveView,
          })}
          action={
            <div className="flex gap-2">
              {hasActiveSearch && (
                <Button variant="outline" size="sm" onClick={() => meta?.setSearch?.(searchBaseline)}>
                  Clear Search
                </Button>
              )}
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={() => meta?.setFilters?.(filtersBaseline)}>
                  Clear Filters
                </Button>
              )}
              {hasActiveContext && setContext && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    for (const condition of clearableContext) setContext(condition.field, null);
                  }}
                >
                  Clear Context
                </Button>
              )}
              {hasActiveView && slug && (
                <Button variant="outline" size="sm" onClick={() => loadViewState(slug, EMPTY_TABLE_STATE, null, true)}>
                  Clear View
                </Button>
              )}
            </div>
          }
        />
      );
    }
    return (
      <DataTableEmpty
        icon={emptyStateConfig?.icon}
        title={emptyStateConfig?.title}
        description={emptyStateConfig?.description}
        action={emptyStateConfig?.action}
      />
    );
  }

  const isFill = mode === 'fill';
  // A group row holding controls (a timeline's window) is taller than one holding labels
  const groupRowHasControls = table
    .getHeaderGroups()
    .slice(0, -1)
    .some((group) => group.headers.some((header) => header.column.columnDef.meta?.groupControls));

  return (
    <TableShortcutsContext.Provider value={keyboard}>
      <div
        ref={setRoot}
        data-slot="data-table"
        className={cn('flex flex-col gap-2', isFill && 'h-full min-h-0', className)}
      >
        <DataTableKeyboard
          table={table}
          selection={selection}
          refetch={refetch}
          activeRowId={activeRowId}
          setActiveRowId={setActiveRowId}
          rowTargets={rowTargets}
          filters={filters ? { toggle: toggleFiltersFromKeyboard, enabled: !locked } : undefined}
          openContext={contextBar ? openContext : undefined}
        />
        {/* Toolbar: the context on the left; search, filters and the View menu on the right */}
        {showToolbar && (
          <div className="flex items-center gap-2">
            <div ref={contextBarRef} className="flex min-w-0 flex-1 items-center gap-2">
              {contextBar && boundContextBar}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {searchConfig && (
                <DataTableSearch
                  columns={searchConfig.columns}
                  searchAll={searchConfig.searchAll}
                  search={search}
                  onSearchChange={onSearchChange}
                />
              )}
              {filters && (
                <div className="relative">
                  <Button
                    variant={filtersOpen || appliedFilterCount > 0 ? 'secondary' : 'outline'}
                    size="sm"
                    className={cn(
                      'h-8 w-8 p-0',
                      (filtersOpen || appliedFilterCount > 0) && 'border border-transparent',
                    )}
                    ref={filterButtonRef}
                    onClick={() => setFiltersOpen((v) => !v)}
                    disabled={locked}
                    aria-label="Toggle filters"
                    aria-keyshortcuts="f"
                  >
                    <Funnel className="h-4 w-4" />
                  </Button>
                  {appliedFilterCount > 0 && (
                    <span className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-0.5 text-[10px] font-medium text-primary-foreground">
                      {appliedFilterCount}
                    </span>
                  )}
                </div>
              )}
              <DataTableViewMenu
                table={table}
                viewsSlug={enableViews && slug ? slug : undefined}
                showColumns={visibilityEnabled}
              />
              {(showImport || showExport) && (
                <DropdownMenu
                  trigger={{
                    children: (
                      <Button variant="outline" size="sm" className="h-8 w-8 p-0" aria-label="Import / Export">
                        <TableProperties className="h-4 w-4" />
                      </Button>
                    ),
                  }}
                  items={[
                    ...(showImport
                      ? [
                          {
                            type: 'item' as const,
                            id: 'import',
                            label: 'Import',
                            icon: ArrowUpFromLine,
                            disabled: importGate.locked,
                            onClick: importDialog.open,
                          },
                        ]
                      : []),
                    ...(showExport
                      ? [
                          {
                            type: 'sub' as const,
                            id: 'export',
                            label: 'Export All',
                            icon: ArrowDownToLine,
                            items: [
                              {
                                type: 'item' as const,
                                id: 'csv',
                                label: 'CSV (.csv)',
                                disabled: exportMutation.isPending || exportGate.locked,
                                onClick: () => exportMutation.mutate('csv'),
                              },
                              {
                                type: 'item' as const,
                                id: 'xlsx',
                                label: 'Excel (.xlsx)',
                                disabled: exportMutation.isPending || exportGate.locked,
                                onClick: () => exportMutation.mutate('xlsx'),
                              },
                              {
                                type: 'item' as const,
                                id: 'xls',
                                label: 'Excel 97-2004 (.xls)',
                                disabled: exportMutation.isPending || exportGate.locked,
                                onClick: () => exportMutation.mutate('xls'),
                              },
                              {
                                type: 'item' as const,
                                id: 'ods',
                                label: 'OpenDocument (.ods)',
                                disabled: exportMutation.isPending || exportGate.locked,
                                onClick: () => exportMutation.mutate('ods'),
                              },
                              {
                                type: 'item' as const,
                                id: 'tsv',
                                label: 'TSV (.tsv)',
                                disabled: exportMutation.isPending || exportGate.locked,
                                onClick: () => exportMutation.mutate('tsv'),
                              },
                            ],
                          },
                        ]
                      : []),
                  ]}
                />
              )}
              {toolbarActions?.actions}
            </div>
          </div>
        )}
        {/* Table container — flex column, fills remaining space */}
        <div
          ref={measuredBox.ref}
          className={cn('relative border rounded-lg overflow-hidden flex flex-col', isFill && 'min-h-0 flex-1')}
          style={{ height: measuredBox.height ?? dataTableModeHeight(mode) }}
        >
          {/* Refetch in flight, or a change waiting on one: previous rows stay, a thin bar runs along the top edge */}
          {(isFetching || isSyncing) && !isLoading && (
            <div
              role="progressbar"
              aria-label="Loading"
              className="pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden bg-primary/15"
            >
              <motion.div
                className="h-full w-1/3 bg-primary"
                initial={{ x: '-100%' }}
                animate={{ x: '300%' }}
                transition={{ duration: 1.1, ease: 'easeInOut', repeat: Number.POSITIVE_INFINITY }}
              />
            </div>
          )}
          {/* A refetch failed with rows on screen: they stay, marked as the earlier answer */}
          {isError && hasRows && !isLoading && <DataTableRefreshFailed refetch={refetch} />}
          {/* The filter panel and the selection bar open independently: filters on top, the selection under them */}
          <AnimatePresence initial={false}>
            {filters && filtersOpen && (
              <motion.div
                key="filters"
                className="shrink-0 overflow-hidden"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              >
                <div ref={filtersPanelRef}>
                  <DataTableFilters filters={filters} table={table} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {selectedCount > 0 && (
              <motion.div
                key="selection"
                className="shrink-0 overflow-hidden"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              >
                <DataTableSelectionBar
                  table={table}
                  selection={selection}
                  importExport={importExport}
                  exportHidden={!exportGate.granted}
                  exportLockTip={exportGate.locked ? lockedTip(exportGate) : undefined}
                >
                  {selectActions?.(table.getFilteredSelectedRowModel().rows, selection)}
                </DataTableSelectionBar>
              </motion.div>
            )}
          </AnimatePresence>

          {/*
          Fixed header + scrolling body — same pattern as the app layout's fixed page header over
          scrolling content: the header lives OUTSIDE the vertical scroller, so the vertical scrollbar
          starts BELOW the header. Horizontal scroll lives on the body (so the sticky actions column
          keeps pinning) and a one-line scrollLeft mirror (syncHeaderScroll) keeps the header columns
          aligned with the body. Both tables are table-fixed with the same minWidth + per-column sizes so
          columns align. No scrollbar-gutter — it reserves a visible empty strip under Safari's overlay
          scrollbars; overlay scrollbars have no width, so the columns line up without it.
        */}
          <div className="flex w-full flex-col flex-1 min-h-0">
            {/* Header region — never scrolls vertically; mirrors the body's horizontal scroll */}
            <div ref={headerScrollRef} onScroll={syncBodyScroll} className="shrink-0 overflow-hidden">
              <table
                className="w-full caption-bottom text-sm table-fixed tabular-nums"
                style={{ minWidth: table.getCenterTotalSize() }}
              >
                {columnWidths}
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup, rowIndex, headerGroups) => (
                    <TableRow
                      key={headerGroup.id}
                      // a group row has no rule under it: its brackets lead into the columns, and an ungrouped column's
                      // empty slot above it merges with its header
                      className={cn(rowIndex < headerGroups.length - 1 && 'border-b-0!')}
                    >
                      {headerGroup.headers.map((header) => {
                        const isActions = header.column.id === 'actions';
                        const headerAlignClass = isActions ? 'justify-end' : 'justify-center';
                        const isGroup = header.subHeaders.length > 0 && !header.isPlaceholder;
                        const isGroupRow = rowIndex < headerGroups.length - 1;
                        const edges = groupEdges(header.column);
                        return (
                          <TableHead
                            key={header.id}
                            colSpan={header.colSpan}
                            style={
                              isActions
                                ? { width: '70px' }
                                : grows(header.column)
                                  ? { minWidth: header.getSize() }
                                  : { width: header.getSize(), minWidth: header.getSize(), maxWidth: header.getSize() }
                            }
                            className={cn(
                              'relative group/resize',
                              // actions header stays pinned on horizontal scroll; z-20 keeps it above the
                              // regular header cells that scroll underneath it.
                              isActions ? 'text-right sticky right-0 z-20' : 'text-center',
                              // grouped, the two rows together take one ungrouped header row's height
                              isGroupRow && (groupRowHasControls ? 'h-8 px-0 align-middle' : 'h-5 px-0 align-bottom'),
                              !isGroupRow && headerGroups.length > 1 && (groupRowHasControls ? 'h-11' : 'h-7'),
                              // a group and the column headers under it share one tint, edged where the group starts and ends
                              (isGroup || edges.inGroup) && 'bg-primary/5',
                              isGroup && 'border-x border-border',
                              edges.isFirst && 'border-l border-border',
                              edges.isLast && 'border-r border-border',
                            )}
                            aria-sort={
                              header.column.getCanSort()
                                ? header.column.getIsSorted() === 'asc'
                                  ? 'ascending'
                                  : header.column.getIsSorted() === 'desc'
                                    ? 'descending'
                                    : 'none'
                                : undefined
                            }
                          >
                            {/*
                            Sticky actions header: an opaque bg-muted overlay so columns scrolling under it
                            don't bleed through. It leaves the bottom 1px transparent, so the parent <tr>'s
                            natural border-b shows through unmodified — no alignment math needed.
                          */}
                            {isActions && (
                              <div
                                aria-hidden
                                className="pointer-events-none absolute inset-x-0 top-0 bottom-px bg-muted backdrop-blur-sm"
                              />
                            )}
                            <div
                              className={cn(
                                isActions ? 'relative' : undefined,
                                // an ungrouped column's title rises by half the group row so it centres across both rows
                                !isGroupRow &&
                                  headerGroups.length > 1 &&
                                  !edges.inGroup &&
                                  (groupRowHasControls ? '-translate-y-4' : '-translate-y-2.5'),
                              )}
                            >
                              {header.isPlaceholder ? null : isGroup ? (
                                <GroupBracket controls={header.column.columnDef.meta?.groupControls}>
                                  {typeof header.column.columnDef.header === 'string'
                                    ? header.column.columnDef.header
                                    : flexRender(header.column.columnDef.header, header.getContext())}
                                </GroupBracket>
                              ) : typeof header.column.columnDef.header === 'string' ? (
                                <div className={cn('flex min-w-0', headerAlignClass)}>
                                  <DataTableColumnHeader
                                    column={header.column}
                                    title={header.column.columnDef.header}
                                  />
                                </div>
                              ) : (
                                flexRender(header.column.columnDef.header, header.getContext())
                              )}
                            </div>
                            {!meta?.lockedColumnSizing && header.column.getCanResize() && (
                              <div
                                onPointerDown={header.getResizeHandler()}
                                onTouchStart={header.getResizeHandler()}
                                className={cn(
                                  'absolute top-0 right-0 w-1 h-full cursor-col-resize select-none touch-none z-10',
                                  'opacity-0 group-hover/resize:opacity-100 hover:bg-primary/50',
                                  header.column.getIsResizing() && 'opacity-100 bg-primary',
                                )}
                              />
                            )}
                          </TableHead>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableHeader>
              </table>
            </div>

            {/* Body region — the only vertical scroller (scrollbar begins here, below the header) and the
              horizontal-scroll driver that the header mirrors. */}
            <div
              ref={bodyScrollRef}
              onScroll={syncHeaderScroll}
              className="relative flex flex-col flex-1 min-h-0 overflow-auto overscroll-auto"
            >
              {!locked && (isLoading || hasRows) && (
                <table
                  className="w-full caption-bottom text-sm table-fixed tabular-nums"
                  style={{ minWidth: table.getCenterTotalSize() }}
                >
                  {columnWidths}
                  <TableBody className={cn('transition-opacity', isSyncing && !isLoading && 'opacity-60')}>
                    {isLoading
                      ? Array.from(
                          { length: table.getState().pagination?.pageSize ?? 20 },
                          (_, i) => `skeleton-row-${i}`,
                        ).map((rowKey) => (
                          <TableRow key={rowKey}>
                            {Array.from({ length: columnCount }, (_, i) => `${rowKey}-cell-${i}`).map((cellKey) => (
                              <TableCell key={cellKey} className={densityClasses[density]}>
                                <Skeleton className="h-5 w-full" />
                              </TableCell>
                            ))}
                          </TableRow>
                        ))
                      : withRowReorder(
                          table.getRowModel().rows.map((row, index) => {
                            const externallySelected = selectedRowId != null && row.id === selectedRowId;
                            const isSelected = row.getIsSelected() || externallySelected;
                            const rowProps = {
                              'data-state': isSelected ? 'selected' : undefined,
                              'data-row-id': row.id,
                              'data-active': row.id === activeRowId || undefined,
                              onPointerDown: () => setActiveRowId(row.id),
                              className: 'group animate-in fade-in duration-300',
                              style: {
                                animationDelay: `${Math.min(index, 12) * 25}ms`,
                                animationFillMode: 'both' as const,
                              },
                            };
                            const cells = row.getVisibleCells().map((cell, cellIndex, visibleCells) => {
                              const ring = activeRowRing(cellIndex === 0, cellIndex === visibleCells.length - 1);
                              const isActionsCell = cell.column.id === 'actions';
                              const isFlush = !isActionsCell && cell.column.columnDef.meta?.flush === true;
                              const edges = groupEdges(cell.column);
                              return (
                                <TableCell
                                  key={cell.id}
                                  className={cn(
                                    isFlush ? 'relative p-0' : densityClasses[density],
                                    edges.isFirst && 'border-l border-border/60',
                                    edges.isLast && 'border-r border-border/60',
                                    isActionsCell
                                      ? 'group/actions px-2 sticky right-0 z-10 has-[>[data-row-actions]:empty]:pointer-events-none'
                                      : ring,
                                    onRowClick && !isActionsCell ? 'cursor-pointer' : undefined,
                                  )}
                                  onClick={onRowClick && !isActionsCell ? () => onRowClick(row.original) : undefined}
                                  style={
                                    isActionsCell
                                      ? { width: '70px' }
                                      : grows(cell.column)
                                        ? { minWidth: cell.column.getSize() }
                                        : {
                                            width: cell.column.getSize(),
                                            minWidth: cell.column.getSize(),
                                            maxWidth: cell.column.getSize(),
                                          }
                                  }
                                >
                                  {/*
                                    Sticky actions cell: the frosted bg + scroll shadow live in an absolute
                                    overlay that leaves the bottom 1px transparent. The parent <tr>'s natural
                                    border-b shows through unmodified — guarantees pixel-perfect alignment with
                                    the other cells' row dividers. A row with no actions has no frosted bg, so the
                                    column scrolled under it stays readable; the ring is drawn apart to stay on.
                                  */}
                                  {isActionsCell && (
                                    <>
                                      <div
                                        aria-hidden
                                        className="pointer-events-none absolute inset-x-0 top-0 bottom-px bg-card/40 backdrop-blur-sm group-hover:bg-muted/30 group-data-[state=selected]:bg-muted/40 group-data-[active=true]:bottom-0 group-has-[>[data-row-actions]:empty]/actions:hidden"
                                      />
                                      <div
                                        aria-hidden
                                        className={cn(
                                          'pointer-events-none absolute inset-x-0 top-0 bottom-px group-data-[active=true]:bottom-0',
                                          ring,
                                        )}
                                      />
                                    </>
                                  )}
                                  {isFlush ? (
                                    flexRender(cell.column.columnDef.cell, cell.getContext())
                                  ) : (
                                    <div
                                      data-row-actions={isActionsCell || undefined}
                                      className={cn(
                                        isActionsCell
                                          ? 'relative flex items-center justify-end'
                                          : 'overflow-hidden text-center',
                                      )}
                                    >
                                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </div>
                                  )}
                                </TableCell>
                              );
                            });
                            // a row without a place in the order stays a plain row: no grip, no drops on it
                            return rowReorder && (!rowReorder.canMove || rowReorder.canMove(row.original)) ? (
                              <SortableTableRow
                                key={row.id}
                                rowId={row.id}
                                disabledReason={rowReorder.disabledReason}
                                {...rowProps}
                              >
                                <RowShortcutsContext.Provider value={{ rowId: row.id, register: registerRow }}>
                                  {cells}
                                </RowShortcutsContext.Provider>
                              </SortableTableRow>
                            ) : (
                              <TableRow key={row.id} {...rowProps}>
                                <RowShortcutsContext.Provider value={{ rowId: row.id, register: registerRow }}>
                                  {cells}
                                </RowShortcutsContext.Provider>
                              </TableRow>
                            );
                          }),
                        )}
                  </TableBody>
                </table>
              )}
              {(locked || (!isLoading && !hasRows)) && (
                <div className="flex flex-1 items-center justify-center">{renderNoRows()}</div>
              )}
            </div>
          </div>
        </div>

        {/* Pagination — hidden in compact and fill modes when all rows fit on one page */}
        {(!hidesSinglePagePagination(mode) || table.getRowCount() > (table.getState().pagination?.pageSize ?? 20)) && (
          <DataTablePagination table={table} />
        )}

        {/* Import dialog */}
        {importExport?.importEndpoint && showImport && (
          <DataTableImportDialog
            handle={importDialog}
            columns={importExport.columns}
            sampleData={importExport.sampleData}
            importEndpoint={importExport.importEndpoint}
            filename={importExport.filename}
            onSuccess={importExport.onSuccess}
          />
        )}
      </div>
    </TableShortcutsContext.Provider>
  );
}

DataTable.displayName = 'DataTable';
