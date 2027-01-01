import type { ColumnDef, Row, RowSelectionState } from '@tanstack/react-table';
import { getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable } from '@tanstack/react-table';
import { deepEqual } from 'fast-equals';
import pluralize from 'pluralize-esm';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FilterCondition, SearchState } from '../../../types/conditions';
import type { DensityType, TableState } from '../../../types/table-state';
import {
  hasEveryDefault,
  holdsResetDefaults,
  missingDefaults,
  readValue,
  readValues,
  withDefaults,
} from '../../../utils/conditions';
import { holdsRolledPresets, withRolledPresets } from '../../DateInput/rangePresets';
import { DEFAULT_SELECTION_LIMIT, withinSelectionLimit } from '../selectionLimit';
import { useDataTableStore } from '../store/store';
import { useTableSlice } from '../store/useTableSlice';
import type { DataTableInstance, DataTableSelection } from '../types';
import { useAutoUpsert } from './useAutoUpsert';

export interface DataTableServerState<TData> {
  result?: TData[];
  count?: number;
  state?: TableState;
  activeViewId?: string | null;
}

export interface DataTableQuery<TData> {
  data?: DataTableServerState<TData>;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: unknown;
  refetch?: () => unknown;
}

interface UseDataTableOptions<TData> {
  columns: ColumnDef<TData, unknown>[];
  slug: string;
  label: string;
  query?: DataTableQuery<TData>;
  enableSorting?: boolean;
  enableMultiSort?: boolean;
  enableRowSelection?: boolean | ((row: Row<TData>) => boolean);
  // The most rows that can be ticked, across pages — what a bulk action takes as a list of ids; 500 unless given
  selectionLimit?: number;
  // A row's id, which keeps its tick across pages; defaults to the row's `id`, or its index when rows have no unique id
  getRowId?: (row: TData) => string;
  enableHiding?: boolean;
  enableColumnResizing?: boolean;
  /** Called after the user's changes are saved — the page refetches its rows here */
  onStatePush?: () => unknown;
  /** Context bar defaults: each fills its field whenever `filters.context` is missing it — on the first load, on a view
   * switch, or when the default first becomes available. A context control with a default can't be cleared. */
  defaultContext?: FilterCondition[];
  /** Context bar starting values that can be cleared: each fills its field when the table opens and the field is empty,
   * unless a saved view is active; cleared, it stays cleared until the table is opened again. */
  defaultClearableContext?: FilterCondition[];
  /** Filter panel starting values, filled and cleared the same way as defaultClearableContext. */
  defaultClearableFilters?: FilterCondition[];
  resetOnOpen?: string[];
}

const NO_CONDITIONS: FilterCondition[] = [];
const NO_ROW_SELECTION: RowSelectionState = {};

// A row's own `id`, when every row on the page has a distinct one
function rowIdsOf<TData>(rows: TData[]): string[] | null {
  const ids = rows.map((row) => (row as { id?: unknown } | null)?.id);
  if (!ids.every((id) => typeof id === 'string' || typeof id === 'number')) return null;
  const unique = new Set(ids.map(String));
  return unique.size === ids.length ? [...unique] : null;
}
const NO_FIELDS: string[] = [];
const NO_ROWS: never[] = [];

// The leaf column ids in definition order, resolved the way TanStack names columns
function leafColumnIds<TData>(columns: ColumnDef<TData, unknown>[]): string[] {
  return columns.flatMap((column) => {
    if ('columns' in column && column.columns) return leafColumnIds(column.columns);
    if (column.id) return [column.id];
    if ('accessorKey' in column && typeof column.accessorKey === 'string')
      return [column.accessorKey.replace(/\./g, '_')];
    return typeof column.header === 'string' ? [column.header] : [];
  });
}

// The columns that start hidden, as a visibility the saved state's own choices override
function hiddenByDefault<TData>(columns: ColumnDef<TData, unknown>[]): Record<string, boolean> {
  return Object.fromEntries(
    columns.flatMap((column): [string, boolean][] => {
      if ('columns' in column && column.columns) return Object.entries(hiddenByDefault(column.columns));
      return column.meta?.hidden ? leafColumnIds([column]).map((id) => [id, false]) : [];
    }),
  );
}

// A saved column order that predates a column: the new one goes after its neighbour in the definitions (TanStack would
// put it last, past the actions and outside its group) and columns no longer defined drop out
function withDefinedColumns(savedOrder: string[], definedIds: string[]): string[] {
  if (savedOrder.length === 0) return savedOrder;
  const order = savedOrder.filter((id) => definedIds.includes(id));
  definedIds.forEach((id, index) => {
    if (order.includes(id)) return;
    const previous = definedIds
      .slice(0, index)
      .reverse()
      .find((defined) => order.includes(defined));
    order.splice(previous ? order.indexOf(previous) + 1 : 0, 0, id);
  });
  return order;
}

// Creates a fully configured TanStack Table instance with persisted state
export function useDataTable<TData>({
  columns,
  slug,
  label,
  query,
  enableMultiSort = true,
  enableRowSelection = true,
  selectionLimit = DEFAULT_SELECTION_LIMIT,
  getRowId,
  enableHiding = true,
  enableSorting = true,
  enableColumnResizing = true,
  onStatePush,
  defaultContext,
  defaultClearableContext,
  defaultClearableFilters,
  resetOnOpen = NO_FIELDS,
}: UseDataTableOptions<TData>): DataTableInstance<TData> {
  const serverState = query?.data;
  const {
    // State
    activeState,
    activeViewId,
    activeViewState,
    sorting,
    // Dirty flags
    isViewDirty,
    isFiltersDirty,
    isSearchDirty,
    // Actions
    updateActiveState,
    setFilters,
    setFilter,
    setContext,
    setSearch,
    setPagination,
    handleSortingChange,
  } = useTableSlice(slug);

  // Init in useLayoutEffect to avoid mutating the Zustand store during render (breaks useSyncExternalStore)
  const initializedSlug = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (initializedSlug.current !== slug) {
      useDataTableStore.getState().initTable(slug, { pinSelectColumn: enableRowSelection !== false });
      initializedSlug.current = slug;
    }
  }, [slug, enableRowSelection]);

  // Defaults compared by value, so an inline array doesn't refire every render
  const nextDefaults = defaultContext ?? NO_CONDITIONS;
  const [defaults, setDefaults] = useState(nextDefaults);
  if (!deepEqual(defaults, nextDefaults)) setDefaults(nextDefaults);
  const nextClearableContext = defaultClearableContext ?? NO_CONDITIONS;
  const [clearableContext, setClearableContext] = useState(nextClearableContext);
  if (!deepEqual(clearableContext, nextClearableContext)) setClearableContext(nextClearableContext);
  const nextClearableFilters = defaultClearableFilters ?? NO_CONDITIONS;
  const [clearableFilters, setClearableFilters] = useState(nextClearableFilters);
  if (!deepEqual(clearableFilters, nextClearableFilters)) setClearableFilters(nextClearableFilters);

  // Shows the server's stored state once per visit, before paint; the store outlives the component, so a slug shown on
  // an earlier visit is shown again
  const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
  // What was typed into the search before the stored state came, which goes on top of it
  const earlySearch = useRef<{ slug: string; search: SearchState } | null>(null);
  useLayoutEffect(() => {
    if (!serverState?.state || loadedSlug === slug) return;
    const { loadViewState, setSearch: applySearch } = useDataTableStore.getState();
    loadViewState(slug, serverState.state, serverState.activeViewId ?? null);
    if (earlySearch.current?.slug === slug) applySearch(slug, earlySearch.current.search);
    earlySearch.current = null;
    setLoadedSlug(slug);
  }, [serverState?.state, serverState?.activeViewId, slug, loadedSlug]);

  // Ready to save once the stored state is shown — at once for a table whose server keeps no state
  const isReady = loadedSlug === slug || (serverState != null && serverState.state == null);

  // When the stored state is shown, each default it lacks is filled in as though the user picked it, so it is saved and
  // the rows refetched. On the first fill of a visit, a reset-on-open default also replaces the stored value, and a
  // clearable default fills its field when empty (not under a saved view, which keeps what it saved). A value saved with
  // a preset ("this month", "today") is moved on to the days it stands for now, in the context and the panel
  const context = activeState.filters.context;
  const panel = activeState.filters.panel;
  const openedSlug = useRef<string | null>(null);
  const [clearableSeed, setClearableSeed] = useState<{
    slug: string;
    context: FilterCondition[];
    panel: FilterCondition[];
  } | null>(null);
  useLayoutEffect(() => {
    if (loadedSlug !== slug) return;
    const isOpening = openedSlug.current !== slug;
    openedSlug.current = slug;
    const filled = withDefaults(withRolledPresets(context), defaults, { isOpening, resetOnOpen });
    const addedOrReplaced = filled.filter((condition) => !context.includes(condition));
    for (const condition of addedOrReplaced) setContext(condition.field, condition);
    const rolledPanel = withRolledPresets(panel);
    for (const condition of rolledPanel) if (!panel.includes(condition)) setFilter(condition.field, condition);
    if (isOpening && activeViewId === null) {
      const seededContext = missingDefaults(filled, clearableContext);
      const seededPanel = missingDefaults(rolledPanel, clearableFilters);
      for (const condition of seededContext) setContext(condition.field, condition);
      for (const condition of seededPanel) setFilter(condition.field, condition);
      if (seededContext.length > 0 || seededPanel.length > 0) {
        setClearableSeed({ slug, context: seededContext, panel: seededPanel });
      }
    }
  }, [
    loadedSlug,
    slug,
    defaults,
    clearableContext,
    clearableFilters,
    activeViewId,
    resetOnOpen,
    context,
    panel,
    setContext,
    setFilter,
  ]);

  const contextValue = useCallback((field: string) => readValue(context, field), [context]);
  const contextValues = useCallback((field: string) => readValues(context, field), [context]);

  // The context and panel the server echoes back — the ones the rows on screen were fetched with
  const echoedContext = serverState?.state?.filters.context;
  const echoedPanel = serverState?.state?.filters.panel;

  // The opening reset is done once the server echoes every reset-on-open default, or once the user picks a value
  const [resetDoneSlug, setResetDoneSlug] = useState<string | null>(null);
  const isAwaitingReset =
    resetDoneSlug !== slug && echoedContext != null && !holdsResetDefaults(echoedContext, defaults, resetOnOpen);
  useLayoutEffect(() => {
    if (echoedContext != null && !isAwaitingReset && resetDoneSlug !== slug) setResetDoneSlug(slug);
  }, [echoedContext, isAwaitingReset, resetDoneSlug, slug]);
  // The clearable defaults filled on opening are done once the server echoes them, or once the user changes a filter
  const [clearableDoneSlug, setClearableDoneSlug] = useState<string | null>(null);
  const isAwaitingClearable =
    clearableSeed?.slug === slug &&
    clearableDoneSlug !== slug &&
    ((echoedContext != null && !hasEveryDefault(echoedContext, clearableSeed.context)) ||
      (echoedPanel != null && !hasEveryDefault(echoedPanel, clearableSeed.panel)));
  useLayoutEffect(() => {
    if (clearableSeed?.slug === slug && !isAwaitingClearable && clearableDoneSlug !== slug) {
      setClearableDoneSlug(slug);
    }
  }, [clearableSeed, isAwaitingClearable, clearableDoneSlug, slug]);
  const setUserContext = useCallback(
    (...args: Parameters<typeof setContext>) => {
      setResetDoneSlug(slug);
      setClearableDoneSlug(slug);
      setContext(...args);
    },
    [slug, setContext],
  );
  const setUserFilter = useCallback(
    (...args: Parameters<typeof setFilter>) => {
      setClearableDoneSlug(slug);
      setFilter(...args);
    },
    [slug, setFilter],
  );
  const setUserSearch = useCallback(
    (search: SearchState) => {
      if (!isReady) earlySearch.current = { slug, search };
      setSearch(search);
    },
    [slug, isReady, setSearch],
  );
  const setUserFilters = useCallback(
    (...args: Parameters<typeof setFilters>) => {
      setClearableDoneSlug(slug);
      setFilters(...args);
    },
    [slug, setFilters],
  );

  // The rows on screen were fetched without a default, with a value the opening reset replaces, or with a preset's old
  // days — keep the skeleton
  const isAwaitingDefaults =
    isAwaitingReset ||
    isAwaitingClearable ||
    (echoedContext != null && (!hasEveryDefault(echoedContext, defaults) || !holdsRolledPresets(echoedContext))) ||
    (echoedPanel != null && !holdsRolledPresets(echoedPanel));

  // Column state — defaults come from EMPTY_TABLE_STATE via useTableSlice and loadViewState merge
  const { columnSizing, columnPinning, lockedColumnSizing } = activeState;
  const definedIds = useMemo(() => leafColumnIds(columns), [columns]);
  const columnVisibility = useMemo(
    () => ({ ...hiddenByDefault(columns), ...activeState.columnVisibility }),
    [columns, activeState.columnVisibility],
  );
  const columnOrder = useMemo(
    () => withDefinedColumns(activeState.columnOrder, definedIds),
    [activeState.columnOrder, definedIds],
  );
  // Filter + UI state
  const { filterOrder, filterVisibility, density } = activeState;

  const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);

  const meta = useMemo(
    () => ({
      // Identity
      slug,
      singular: pluralize.singular(capitalizedLabel),
      plural: pluralize.plural(capitalizedLabel),
      selectionLimit,

      // Column sizing
      lockedColumnSizing,
      toggleLockColumnSizing: () =>
        updateActiveState((prev) => ({ ...prev, lockedColumnSizing: !prev.lockedColumnSizing })),

      // Filter visibility & order
      filterOrder,
      filterVisibility,
      setFilterOrder: (order: string[]) => updateActiveState((prev) => ({ ...prev, filterOrder: order })),
      toggleFilterVisibility: (id: string) =>
        updateActiveState((prev) => ({
          ...prev,
          filterVisibility: { ...prev.filterVisibility, [id]: !(prev.filterVisibility[id] ?? true) },
        })),

      // Density
      density,
      setDensity: (d: DensityType) => updateActiveState((prev) => ({ ...prev, density: d })),

      // View dirty state
      isViewDirty,
      isFiltersDirty,
      isSearchDirty,
      activeViewState,

      // Filters
      setFilters: (filters: Parameters<typeof setFilters>[0]) => setUserFilters(filters),
      setFilter: setUserFilter,
      setContext: setUserContext,
      contextValue,
      contextValues,
      defaultContext: defaults,
      isAwaitingDefaults,
      isLoaded: isReady,

      // Search
      search: activeState.search,
      setSearch: setUserSearch,
    }),
    [
      selectionLimit,
      slug,
      capitalizedLabel,
      lockedColumnSizing,
      filterOrder,
      filterVisibility,
      density,
      isViewDirty,
      isFiltersDirty,
      isSearchDirty,
      activeViewState,
      updateActiveState,
      setUserFilters,
      setUserFilter,
      setUserContext,
      contextValue,
      contextValues,
      defaults,
      isAwaitingDefaults,
      isReady,
      activeState.search,
      setUserSearch,
    ],
  );

  const isSyncing = useAutoUpsert(slug, isReady, onStatePush);

  const data = serverState?.result ?? NO_ROWS;
  const totalRows = serverState?.count;

  // Rows are ticked by id, so a tick stays with its row when the page changes; rows without a unique id fall back to
  // their index on the page
  const ownIds = useMemo(() => (getRowId ? null : rowIdsOf(data)), [getRowId, data]);
  const resolveRowId = useCallback(
    (row: TData, index: number) => (getRowId ? getRowId(row) : (ownIds?.[index] ?? String(index))),
    [getRowId, ownIds],
  );

  // Selection: the ticked rows' ids, kept across pages
  const [rowSelection, setRowSelection] = useState<RowSelectionState>(NO_ROW_SELECTION);
  const clearSelection = useCallback(() => setRowSelection(NO_ROW_SELECTION), []);

  // Ticks kept by row id outlive a filter or search change, so a selection can be built across several filters; ticks
  // kept by position on the page would land on other rows once the rows change, so those start over
  const tickedByPosition = !getRowId && ownIds === null;
  const selectionScope = JSON.stringify([activeState.filters, activeState.search]);
  const scopeRef = useRef(selectionScope);
  useLayoutEffect(() => {
    if (scopeRef.current === selectionScope) return;
    scopeRef.current = selectionScope;
    if (tickedByPosition) clearSelection();
  }, [selectionScope, tickedByPosition, clearSelection]);

  // A row can be ticked while the ticks have room, or unticked when it is ticked
  const tickedCount = useMemo(() => Object.values(rowSelection).filter(Boolean).length, [rowSelection]);
  const selectableRow = useCallback(
    (row: Row<TData>) => {
      const allowed = typeof enableRowSelection === 'function' ? enableRowSelection(row) : enableRowSelection;
      return allowed && (row.getIsSelected() || tickedCount < selectionLimit);
    },
    [enableRowSelection, tickedCount, selectionLimit],
  );

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      rowSelection,
      columnVisibility,
      columnOrder,
      columnSizing,
      columnPinning,
      pagination: {
        pageIndex: activeState.pagination.limit > 0 ? activeState.pagination.offset / activeState.pagination.limit : 0,
        pageSize: activeState.pagination.limit,
      },
    },
    getRowId: resolveRowId,
    onRowSelectionChange: (updater) => {
      const changed = typeof updater === 'function' ? updater(rowSelection) : updater;
      setRowSelection(withinSelectionLimit(rowSelection, changed, selectionLimit));
    },
    onSortingChange: handleSortingChange,
    onPaginationChange: (updater) => {
      const current = {
        pageIndex: activeState.pagination.limit > 0 ? activeState.pagination.offset / activeState.pagination.limit : 0,
        pageSize: activeState.pagination.limit,
      };
      const newVal = typeof updater === 'function' ? updater(current) : updater;
      setPagination({ limit: newVal.pageSize, offset: newVal.pageIndex * newVal.pageSize });
    },
    onColumnVisibilityChange: (updater) => {
      const current = columnVisibility;
      const newVal = typeof updater === 'function' ? updater(current) : updater;
      updateActiveState((prev) => ({ ...prev, columnVisibility: newVal }));
    },
    onColumnPinningChange: (updater) => {
      const current = activeState.columnPinning;
      const raw = typeof updater === 'function' ? updater(current) : updater;
      const newVal = { left: raw.left ?? [], right: raw.right ?? [] };
      updateActiveState((prev) => ({ ...prev, columnPinning: newVal }));
    },
    onColumnOrderChange: (updater) => {
      const current = columnOrder;
      const newVal = typeof updater === 'function' ? updater(current) : updater;
      updateActiveState((prev) => ({ ...prev, columnOrder: newVal }));
    },
    onColumnSizingChange: (updater) => {
      if (!lockedColumnSizing) {
        const current = activeState.columnSizing;
        const newVal = typeof updater === 'function' ? updater(current) : updater;
        updateActiveState((prev) => ({ ...prev, columnSizing: newVal }));
      }
    },
    columnResizeMode: 'onChange',
    enableColumnResizing: enableColumnResizing && !lockedColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    rowCount: totalRows ?? 0,
    enableSorting,
    enableMultiSort,
    enableRowSelection: selectableRow,
    enableHiding,
    meta,
  });

  const tickedIds = useMemo(
    () => Object.entries(rowSelection).flatMap(([id, ticked]) => (ticked ? [id] : [])),
    [rowSelection],
  );
  // Every row seen on any page, by id, so a row ticked on another page can still be read (exported) from here
  const seenRows = useRef(new Map<string, TData>());
  const tickedRows = useMemo(() => {
    data.forEach((row, index) => {
      seenRows.current.set(resolveRowId(row, index), row);
    });
    return tickedIds.flatMap((id) => seenRows.current.get(id) ?? []);
  }, [data, resolveRowId, tickedIds]);
  const selection = useMemo<DataTableSelection<TData>>(
    () => ({
      ids: tickedIds,
      rows: tickedRows,
      count: tickedIds.length,
      limit: selectionLimit,
      clear: clearSelection,
    }),
    [tickedIds, tickedRows, selectionLimit, clearSelection],
  );

  // What <DataTable table={…}> renders: the table with the query's loading and error states
  return {
    table,
    isLoading: query?.isLoading ?? false,
    isFetching: query?.isFetching ?? false,
    isSyncing,
    isError: query?.isError ?? false,
    error: query?.error,
    refetch: query?.refetch,
    contextValue,
    isLoaded: isReady,
    selection,
  };
}
