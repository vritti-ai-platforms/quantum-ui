import type { DraggableAttributes } from '@dnd-kit/core';
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { CellContext, ColumnDef, Row } from '@tanstack/react-table';
import { GripVertical } from 'lucide-react';
import type React from 'react';
import { createContext, useContext, useMemo } from 'react';
import { TableRow } from '../../../../shadcn/shadcnTable';
import { cn } from '../../../../shadcn/utils';
import { Button } from '../../Button';
import { moveFromDrop } from '../rowMove';
import type { DataTableRowReorder } from '../types';

interface RowHandleContextValue {
  attributes: DraggableAttributes;
  listeners: SyntheticListenerMap | undefined;
  setActivatorNodeRef: (element: HTMLElement | null) => void;
  disabledReason?: string;
}

const RowHandleContext = createContext<RowHandleContextValue | null>(null);

interface RowReorderAreaProps<TData> {
  rows: Row<TData>[];
  reorder: DataTableRowReorder<TData>;
  children: React.ReactNode;
}

// Makes the body's rows draggable by their grip (pointer, or space + arrow keys) and reports each drop once as a move
export function RowReorderArea<TData>({ rows, reorder, children }: RowReorderAreaProps<TData>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // rows without a place in the order neither move nor take drops
  const ids = useMemo(
    () => rows.filter((row) => !reorder.canMove || reorder.canMove(row.original)).map((row) => row.id),
    [rows, reorder],
  );

  // Reports the drop as a move next to the row it landed on
  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    const move = moveFromDrop(ids, String(active.id), String(over.id));
    if (move) reorder.onMove(move);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      // auto-scroll feeds back on itself here: the dragged row grows the scroll box it is in, which scrolls further and
      // carries the row away; the wheel still scrolls while dragging
      autoScroll={false}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

interface SortableTableRowProps extends React.ComponentPropsWithoutRef<typeof TableRow> {
  rowId: string;
  disabledReason?: string;
}

// A body row that moves while it is dragged; its grip cell reads the drag handle from context. A row without a place
// in the order is rendered as a plain row instead, so it has no grip and takes no drops
export function SortableTableRow({
  rowId,
  disabledReason,
  style,
  className,
  children,
  ...props
}: SortableTableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: rowId,
    disabled: disabledReason != null,
  });
  const handle = useMemo(
    () => ({ attributes, listeners, setActivatorNodeRef, disabledReason }),
    [attributes, listeners, setActivatorNodeRef, disabledReason],
  );
  return (
    <RowHandleContext.Provider value={handle}>
      <TableRow
        ref={setNodeRef}
        // only up and down: a row never slides sideways out of its table
        style={{ ...style, transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
        className={cn(className, isDragging && 'relative z-20 bg-card shadow-raised')}
        data-dragging={isDragging || undefined}
        {...props}
      >
        {children}
      </TableRow>
    </RowHandleContext.Provider>
  );
}

// The grip in a draggable row; disabled with its reason while rows cannot be reordered, absent on a row that has no
// place in the order
function RowDragHandle() {
  const handle = useContext(RowHandleContext);
  if (!handle) return null;
  return (
    <Button
      ref={handle.setActivatorNodeRef}
      type="button"
      variant="ghost"
      size="icon-xs"
      className="size-5 cursor-grab text-muted-foreground active:cursor-grabbing"
      aria-label="Drag to reorder"
      disabled={handle.disabledReason != null}
      disabledTip={handle.disabledReason}
      {...handle.attributes}
      {...handle.listeners}
    >
      <GripVertical />
    </Button>
  );
}

// A narrow first column holding each row's drag grip; pair it with DataTable's `rowReorder`
export function getDragHandleColumn<TData>(): ColumnDef<TData, unknown> {
  return {
    id: 'drag',
    header: () => null,
    cell: (_context: CellContext<TData, unknown>) => <RowDragHandle />,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 40,
    meta: { label: 'Reorder' },
  };
}
