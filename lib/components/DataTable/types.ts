import type { Row, RowData, Table } from '@tanstack/react-table';
import type { FilterCondition, SearchState } from '../../types/conditions';
import type { DensityType, TableState } from '../../types/table-state';
import type { DataTableMode } from './modes';

export type { ColumnDef } from '@tanstack/react-table';

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> {
    // Takes a share of the width the fixed columns leave instead of a fixed width: `true` an equal share, a number a share
    // by weight among the growing columns (7 and 3 split it 7:3); its size is then the least it shrinks to
    grow?: boolean | number;
    // The cell's content fills it edge to edge: no density padding and no centring wrapper, for cells that draw across
    // their whole width (a timeline, an inline bar) and line up with a header filling its cell the same way
    flush?: boolean;
    // Starts the column hidden; the user shows it from the column settings, and the saved state keeps their choice
    hidden?: boolean;
    // Names a column whose header renders a node, for the column settings and export
    label?: string;
    // A column group whose header holds controls rather than a label: they sit on the group's bracket in a taller group
    // row (a timeline's window, over its axis)
    groupControls?: boolean;
  }

  interface TableMeta<TData extends RowData> extends DataTableMeta {}
}

export type { SearchState } from '../../types/conditions';
export type { DensityType } from '../../types/table-state';

// --- Feature config types ---

export interface SearchColumn {
  id: string;
  label: string;
}

export interface DataTableSearchConfig {
  columns: SearchColumn[];
  searchAll?: boolean;
}

// What a table has selected: the rows ticked by id, kept across pages, up to the selection limit
export interface DataTableSelection<TData = unknown> {
  // The ticked rows' ids
  ids: string[];
  // The ticked rows themselves, from whichever page they were ticked on
  rows: TData[];
  // How many rows are ticked, across pages
  count: number;
  // The most rows that can be ticked (useDataTable's selectionLimit)
  limit: number;
  clear: () => void;
}

// The selection bar's actions: the selected rows on the page in view, and the whole selection
export type SelectActions<TData> = (
  selectedRows: Row<TData>[],
  selection: DataTableSelection<TData>,
) => React.ReactNode;

export interface DataTableEmptyConfig {
  icon?: React.ElementType;
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

export interface DataTableToolbarConfig {
  actions?: React.ReactNode;
}

export interface DataTableMeta {
  slug: string;
  singular: string;
  plural: string;
  // The most rows that can be ticked
  selectionLimit: number;
  lockedColumnSizing: boolean;
  toggleLockColumnSizing: () => void;
  filterOrder: string[];
  filterVisibility: Record<string, boolean>;
  setFilterOrder: (order: string[]) => void;
  toggleFilterVisibility: (slug: string) => void;
  density: DensityType;
  setDensity: (d: DensityType) => void;
  isViewDirty: boolean;
  isFiltersDirty: boolean;
  isSearchDirty: boolean;
  activeViewState: TableState | null;
  setFilters: (filters: FilterCondition[]) => void;
  setFilter: (field: string, condition: FilterCondition | null) => void;
  setContext: (field: string, condition: FilterCondition | null) => void;
  contextValue: (field: string) => string | undefined;
  // every value a context field holds: a list as it is, one value as a list of one, an absent field as none
  contextValues: (field: string) => string[];
  defaultContext: FilterCondition[];
  isAwaitingDefaults: boolean;
  isLoaded: boolean;
  search: SearchState;
  setSearch: (search: SearchState) => void;
}

// --- Import/Export config ---

export interface ImportExportColumn {
  key: string;
  label: string;
}

export interface ImportExportConfig<TData = unknown> {
  columns: ImportExportColumn[];
  sampleData?: Record<string, string>[];
  importEndpoint?: string;
  exportEndpoint?: string;
  transformExportRow?: (row: TData) => Record<string, unknown>;
  filename: string;
  onSuccess?: () => void;
  importPermission?: string;
  exportPermission?: string;
}

// --- DataTable component props ---

export interface DataTableInstance<TData> {
  table: Table<TData>;
  isLoading: boolean;
  isFetching: boolean;
  /** A change (filter, sort, page, view) is waiting to be saved and refetched; the rows on screen predate it */
  isSyncing: boolean;
  isError: boolean;
  error: unknown;
  refetch?: () => unknown;
  contextValue: (field: string) => string | undefined;
  isLoaded: boolean;
  selection: DataTableSelection<TData>;
}

// Where a dropped row goes: right before or right after another row (the same values as api-sdk's MoveTypeValues)
export const MoveTypeValues = {
  BEFORE: 'BEFORE',
  AFTER: 'AFTER',
} as const;

export type MoveType = (typeof MoveTypeValues)[keyof typeof MoveTypeValues];

// A dropped row's new place: next to `anchorId`, before or after it — send it to the server as is (api-sdk MoveDto)
export interface RowMove {
  id: string;
  anchorId: string;
  type: MoveType;
}

export interface DataTableRowReorder<TData> {
  // Called once per drop, with the row's new place among the rows on screen
  onMove: (move: RowMove) => void;
  // Why rows cannot be dragged right now (the table is sorted by another column); omitted = they can
  disabledReason?: string;
  // Rows without a place in the order (a blocked supplier) get no grip and take no drops; omitted = every row moves
  canMove?: (row: TData) => boolean;
}

export interface DataTableProps<TData> {
  table: DataTableInstance<TData>;
  searchConfig?: DataTableSearchConfig;
  selectActions?: SelectActions<TData>;
  emptyStateConfig?: DataTableEmptyConfig;
  toolbarActions?: DataTableToolbarConfig;
  filters?: React.ReactNode[];
  /** Controls that set what the table is about (e.g. a site, an as-of date) rather than narrow it; shown at the start
   * of the toolbar, before the views, set apart by a separator. Named filter components here are filters kept in
   * `filters.context` — applied like filters, saved with views, not counted or reset. Elements with a `value` prop are
   * the page's. */
  contextBar?: React.ReactNode;
  className?: string;
  enableViews?: boolean;
  importExport?: ImportExportConfig<TData>;
  mode?: DataTableMode;
  /** Px left between a measured table box (`mode="stepper"`) and the window's bottom; 24 by default. The box never gets
   * shorter than 320px, so a table with content below it stays usable */
  bottomGap?: number;
  permission?: string;
  onRowClick?: (row: TData) => void;
  selectedRowId?: string | null;
  /** Lets the user drag rows by the grip of a `getDragHandleColumn()` column; each drop is reported once as a move */
  rowReorder?: DataTableRowReorder<TData>;
}
