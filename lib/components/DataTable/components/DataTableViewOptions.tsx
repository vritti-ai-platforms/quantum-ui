import type { Column, Table } from '@tanstack/react-table';
import { ArrowUpDown, Columns, Eye, EyeOff, GripVertical, Lock, MoveHorizontal, Pin } from 'lucide-react';
import pluralize from 'pluralize-esm';
import { Switch } from '../../../../shadcn/shadcnSwitch';
import { cn } from '../../../../shadcn/utils';
import { Button } from '../../Button';
import { DropdownMenu } from '../../DropdownMenu';
import { SortableItem, SortableList } from '../../Sortable';

interface DataTableViewOptionsProps<TData> {
  table: Table<TData>;
  className?: string;
}

// Column row with draggable label area, pin, and visibility controls
function SortableColumnItem<TData>({ column }: { column: Column<TData, unknown> }) {
  const isPinned = column.getIsPinned();
  const isVisible = column.getIsVisible();
  const header = column.columnDef.header;
  const label = typeof header === 'string' ? header : (column.columnDef.meta?.label ?? column.id);

  return (
    <SortableItem id={column.id}>
      {({ isDragging, dragHandleProps }) => (
        <div
          className={cn(
            'flex items-center justify-between px-3 py-2 hover:bg-accent/50 transition-colors',
            isDragging && 'opacity-50 bg-accent/30',
          )}
        >
          <div
            ref={dragHandleProps.ref}
            className="flex items-center gap-2 min-w-0 cursor-grab active:cursor-grabbing"
            {...dragHandleProps.attributes}
            {...dragHandleProps.listeners}
          >
            <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-sm truncate">{label}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => column.pin(isPinned ? false : 'left')}
              className={cn(
                'p-1 rounded-sm hover:bg-accent transition-colors',
                isPinned ? 'text-primary-ink fill-primary' : 'text-muted-foreground',
              )}
              aria-label={isPinned ? `Unpin ${column.id}` : `Pin ${column.id}`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => column.toggleVisibility()}
              className={cn(
                'p-1 rounded-sm hover:bg-accent transition-colors',
                isVisible ? 'text-muted-foreground' : 'text-muted-foreground/50',
              )}
              aria-label={isVisible ? `Hide ${column.id}` : `Show ${column.id}`}
            >
              {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      )}
    </SortableItem>
  );
}

// Column settings dropdown with drag-to-reorder, pin, and visibility controls
export function DataTableViewOptions<TData>({ table, className }: DataTableViewOptionsProps<TData>) {
  const meta = table.options.meta;

  // getAllLeafColumns respects columnOrder — getAllColumns does NOT
  const columns = table
    .getAllLeafColumns()
    .filter((column) => typeof column.accessorFn !== 'undefined' && column.getCanHide());

  const sortableColumns = columns.map((col) => ({ id: col.id, column: col }));
  const hiddenColumnCount = columns.filter((col) => !col.getIsVisible()).length;
  const resizedColumnCount = Object.keys(table.getState().columnSizing).length;
  // A saved order that differs from the columns' definition order; an empty one is the definition order
  const definedOrder = table
    .getAllFlatColumns()
    .filter((column) => column.columns.length === 0)
    .map((column) => column.id);
  const savedOrder = table.getState().columnOrder;
  const isReordered = savedOrder.length > 0 && savedOrder.some((id, index) => id !== definedOrder[index]);

  // Reorders the full column order array and persists via table.setColumnOrder
  function handleReorder(reordered: { id: string; column: Column<TData, unknown> }[]) {
    const currentOrder =
      table.getState().columnOrder.length > 0
        ? table.getState().columnOrder
        : table.getAllLeafColumns().map((c) => c.id);

    const reorderedIds = reordered.map((r) => r.id);
    const reorderableSet = new Set(columns.map((c) => c.id));
    let idx = 0;
    const newOrder = currentOrder.map((id) => (reorderableSet.has(id) ? reorderedIds[idx++] : id));

    table.setColumnOrder(newOrder);
  }

  return (
    <div className="relative">
      <DropdownMenu
        trigger={{
          children: (
            <Button
              variant={hiddenColumnCount > 0 ? 'secondary' : 'outline'}
              size="sm"
              className={cn('h-8 w-8 p-0', hiddenColumnCount > 0 && 'border-transparent', className)}
            >
              <Columns className="h-4 w-4" />
              <span className="sr-only">Column settings</span>
            </Button>
          ),
        }}
        contentClassName="w-[260px] p-0"
        align="end"
        items={[
          {
            type: 'custom',
            id: 'column-settings-panel',
            asMenuItem: false,
            render: (
              <>
                {/* Header */}
                <div className="px-3 py-3 border-b">
                  <span className="text-sm font-medium">Column Settings</span>
                  <p className="text-xs text-muted-foreground mt-0.5">Drag to reorder, pin, or hide columns</p>
                </div>

                {/* Resize Lock */}
                {meta?.toggleLockColumnSizing && (
                  <div className="flex items-center justify-between px-3 py-2.5 border-b">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div>
                        <span className="text-sm">Resize Lock</span>
                        <p className="text-xs text-muted-foreground">
                          {meta?.lockedColumnSizing ? 'Column sizes are locked' : 'Columns can be resized'}
                        </p>
                      </div>
                    </div>
                    <Switch
                      size="sm"
                      checked={meta?.lockedColumnSizing ?? false}
                      onCheckedChange={() => meta?.toggleLockColumnSizing()}
                      aria-label="Lock column sizes"
                    />
                  </div>
                )}

                {/* Column widths: drop every saved width so each column falls back to its defined size */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b">
                  <div className="flex items-center gap-2 min-w-0">
                    <MoveHorizontal className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <span className="text-sm">Column Widths</span>
                      <p className="text-xs text-muted-foreground">
                        {resizedColumnCount > 0
                          ? `${pluralize('column', resizedColumnCount, true)} resized`
                          : 'Default widths'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 px-2.5 text-xs"
                    disabled={resizedColumnCount === 0 || !!meta?.lockedColumnSizing}
                    disabledTip={
                      meta?.lockedColumnSizing ? 'Turn off Resize Lock to reset widths' : 'No column has been resized'
                    }
                    onClick={() => table.resetColumnSizing(true)}
                  >
                    Reset
                  </Button>
                </div>

                {/* Column order: drop the saved order so the columns fall back to their defined order */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b">
                  <div className="flex items-center gap-2 min-w-0">
                    <ArrowUpDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <span className="text-sm">Column Order</span>
                      <p className="text-xs text-muted-foreground">{isReordered ? 'Reordered' : 'Default order'}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 px-2.5 text-xs"
                    disabled={!isReordered}
                    disabledTip="Columns are in their default order"
                    onClick={() => table.resetColumnOrder(true)}
                  >
                    Reset
                  </Button>
                </div>

                {/* Column list */}
                <div className="max-h-75 overflow-y-auto py-1">
                  <SortableList items={sortableColumns} onReorder={handleReorder}>
                    {sortableColumns.map((item) => (
                      <SortableColumnItem key={item.id} column={item.column} />
                    ))}
                  </SortableList>
                </div>
              </>
            ),
          },
        ]}
      />
      {hiddenColumnCount > 0 && (
        <span className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-0.5 text-[10px] font-medium text-primary-foreground">
          {hiddenColumnCount}
        </span>
      )}
    </div>
  );
}

DataTableViewOptions.displayName = 'DataTableViewOptions';
