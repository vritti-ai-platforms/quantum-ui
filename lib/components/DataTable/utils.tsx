import type { CellContext, ColumnDef, HeaderContext, SortingState, Table } from '@tanstack/react-table';
import * as xlsxLib from 'xlsx';
import type { SortCondition } from '../../types/conditions';
import { Checkbox } from '../Checkbox';
import type { ImportExportConfig } from './types';

// Converts SortCondition[] to TanStack SortingState
export function sortConditionsToTanstack(sort: SortCondition[]): SortingState {
  return sort.map((s) => ({ id: s.field, desc: s.direction === 'desc' }));
}

// Converts TanStack SortingState to SortCondition[]
export function tanstackToSortConditions(sorting: SortingState): SortCondition[] {
  return sorting.map((s) => ({ field: s.id, direction: s.desc ? ('desc' as const) : ('asc' as const) }));
}

// Returns a pre-configured selection column with header checkbox (select all) and row checkbox
// Why a row can't be ticked once the selection holds as many rows as it may; nothing while it has room
function limitTip<TData>(table: Table<TData>): string | undefined {
  const meta = table.options.meta;
  if (!meta) return undefined;
  const ticked = Object.values(table.getState().rowSelection).filter(Boolean).length;
  if (ticked < meta.selectionLimit) return undefined;
  return `Up to ${meta.selectionLimit} ${meta.plural.toLowerCase()} can be selected at once. Untick some, or narrow the filters.`;
}

export function getSelectionColumn<TData>(): ColumnDef<TData, unknown> {
  return {
    id: 'select',
    header: ({ table }: HeaderContext<TData, unknown>) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        disabled={!table.getRowModel().rows.some((row) => row.getCanSelect())}
        aria-label="Select all"
      />
    ),
    cell: ({ row, table }: CellContext<TData, unknown>) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        disabled={!row.getCanSelect()}
        disabledTip={limitTip(table)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
  };
}

// Downloads a blob as a file
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Transforms selected rows into flat export objects using importExport columns
function transformRows<TData>(rows: TData[], config: ImportExportConfig<TData>): Record<string, string>[] {
  return rows.map((row) => {
    const transformed = config.transformExportRow ? config.transformExportRow(row) : (row as Record<string, unknown>);
    const picked: Record<string, string> = {};
    for (const col of config.columns) {
      picked[col.label] = String(transformed[col.key] ?? '');
    }
    return picked;
  });
}

// Exports selected rows using importExport columns (round-trip compatible with import)
type ExportFormat = 'csv' | 'xlsx' | 'xls' | 'ods' | 'tsv';

const FORMAT_CONFIG: Record<ExportFormat, { ext: string; bookType: string; separator?: string }> = {
  csv: { ext: 'csv', bookType: 'csv' },
  xlsx: { ext: 'xlsx', bookType: 'xlsx' },
  xls: { ext: 'xls', bookType: 'biff8' },
  ods: { ext: 'ods', bookType: 'ods' },
  tsv: { ext: 'tsv', bookType: 'csv', separator: '\t' },
};

export function exportSelectedRows<TData>(
  rows: TData[],
  config: ImportExportConfig<TData>,
  format: ExportFormat,
): void {
  const data = transformRows(rows, config);
  const { ext, bookType, separator } = FORMAT_CONFIG[format];
  const { utils, write } = xlsxLib;
  const ws = utils.json_to_sheet(data);
  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, 'Sheet1');
  const opts = separator
    ? { type: 'array' as const, bookType: bookType as xlsxLib.BookType, FS: separator }
    : { type: 'array' as const, bookType: bookType as xlsxLib.BookType };
  const buf = write(wb, opts);
  downloadBlob(new Blob([buf]), `${config.filename}.${ext}`);
}
