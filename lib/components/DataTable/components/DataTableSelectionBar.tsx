import type { Table } from '@tanstack/react-table';
import { Download } from 'lucide-react';
import { cn } from '../../../../shadcn/utils';
import { formatNumber } from '../../../utils/format';
import { getLocale } from '../../../utils/locale';
import { Button } from '../../Button';
import { DropdownMenu } from '../../DropdownMenu';
import { Progress } from '../../Progress';
import type { DataTableSelection, ImportExportConfig } from '../types';
import { exportSelectedRows } from '../utils';
import { DataTableSelectionActions } from './DataTableSelectionActions';

interface DataTableSelectionBarProps<TData> {
  table: Table<TData>;
  selection: DataTableSelection<TData>;
  children?: React.ReactNode;
  className?: string;
  importExport?: ImportExportConfig<TData>;
  exportHidden?: boolean;
  exportLockTip?: string;
}

const EXPORT_FORMATS = [
  { id: 'csv', label: 'CSV (.csv)' },
  { id: 'xlsx', label: 'Excel (.xlsx)' },
  { id: 'xls', label: 'Excel 97-2004 (.xls)' },
  { id: 'ods', label: 'OpenDocument (.ods)' },
  { id: 'tsv', label: 'TSV (.tsv)' },
] as const;

// One line over the table while rows are selected: the count against the selection limit, then the actions, which
// overflow into More instead of wrapping
export function DataTableSelectionBar<TData>({
  table,
  selection,
  children,
  className,
  importExport,
  exportHidden,
  exportLockTip,
}: DataTableSelectionBarProps<TData>) {
  const meta = table.options.meta;
  const { count, limit } = selection;
  const localeTag = getLocale() ?? 'en-US';
  const number = (value: number) => formatNumber(value, { localeTag }).primary;
  const full = count >= limit;

  if (count === 0) return null;

  // A table that declares no import template still exports its selection, taking the visible columns as the headers
  // and the table slug as the filename — so both paths offer the same formats instead of the bare one a CSV-only
  // fallback gave
  const exportConfig: ImportExportConfig<TData> = importExport ?? {
    columns: table
      .getAllLeafColumns()
      .filter((column) => 'accessorKey' in column.columnDef && column.getIsVisible())
      .map((column) => ({
        key: column.id,
        label:
          typeof column.columnDef.header === 'string'
            ? column.columnDef.header
            : (column.columnDef.meta?.label ?? column.id),
      })),
    filename: meta?.slug ?? 'export',
  };

  const exportAction = exportHidden ? undefined : exportLockTip ? (
    <Button
      variant="outline"
      size="sm"
      className="h-8 text-sm"
      disabled
      disabledTip={exportLockTip}
      startAdornment={<Download className="h-4 w-4" />}
    >
      Export
    </Button>
  ) : (
    <DropdownMenu
      trigger={{ label: 'Export', variant: 'outline' as const, icon: Download, className: 'h-8 text-sm' }}
      items={EXPORT_FORMATS.map((format) => ({
        type: 'item' as const,
        id: format.id,
        label: format.label,
        onClick: () => exportSelectedRows(selection.rows, exportConfig, format.id),
      }))}
    />
  );

  return (
    <div className={cn('flex items-center gap-2 border-b px-4 py-3', className)}>
      <div className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap text-sm">
        <span className="shrink-0 font-medium">
          <span className="font-mono tabular-nums">{number(count)}</span>
          <span className="font-normal text-muted-foreground"> / {number(limit)}</span> selected
        </span>
        <Progress
          aria-label="Selection limit used"
          value={Math.min(100, (count / limit) * 100)}
          variant={full ? 'destructive' : 'default'}
          className="h-1 w-14 shrink-0"
        />
        {full && <span className="shrink-0 text-muted-foreground">· limit reached</span>}
        <Button
          variant="link"
          size="sm"
          className="h-8 shrink-0 px-1 font-normal text-muted-foreground"
          onClick={selection.clear}
          aria-keyshortcuts="Escape"
        >
          Clear
        </Button>
      </div>
      <DataTableSelectionActions trailing={exportAction}>{children}</DataTableSelectionActions>
    </div>
  );
}

DataTableSelectionBar.displayName = 'DataTableSelectionBar';
