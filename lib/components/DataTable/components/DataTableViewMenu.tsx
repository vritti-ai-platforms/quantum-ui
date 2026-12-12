import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Column, Table } from '@tanstack/react-table';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  MoreHorizontal,
  MoveHorizontal,
  Pencil,
  Pin,
  Plus,
  Settings2,
  Share2,
  Trash2,
  TriangleAlert,
  Undo2,
  Users,
} from 'lucide-react';
import pluralize from 'pluralize-esm';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Popover, PopoverContent, PopoverTrigger } from '../../../../shadcn/shadcnPopover';
import { Switch } from '../../../../shadcn/shadcnSwitch';
import { cn } from '../../../../shadcn/utils';
import { useConfirm } from '../../../hooks/useConfirm';
import { type DialogHandle, useDialog } from '../../../hooks/useDialog';
import {
  createView,
  deleteView,
  fetchViews,
  renameView,
  type TableViewRecord,
  toggleShareView,
  updateView,
} from '../../../services/table-views.service';
import { EMPTY_TABLE_STATE, type TableState } from '../../../types/table-state';
import { focusablesIn, moveFocusWithArrows } from '../../../utils/focusNavigation';
import { useTableShortcuts } from '../../../utils/tableShortcuts';
import { Button } from '../../Button';
import { Dialog, DialogActions } from '../../Dialog';
import { DropdownMenu } from '../../DropdownMenu';
import { Form } from '../../Form';
import { SortableItem, SortableList } from '../../Sortable';
import { TextField } from '../../TextField';
import { useDataTableStore, viewStatesEqual } from '../store/store';
import type { DensityType } from '../types';

const VIEWS_QK = (slug: string) => ['quantum-ui', 'table-views', slug] as const;

const DENSITIES: { value: DensityType; label: string }[] = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Normal' },
  { value: 'comfortable', label: 'Comfortable' },
];

const viewNameSchema = z.object({
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required').max(100, 'Name is too long'),
});

type ViewNameForm = z.infer<typeof viewNameSchema>;

// A dialog handle for a dialog this menu opens and closes itself
function handleFor(open: boolean, onClose: () => void): DialogHandle {
  return {
    isOpen: open,
    open: () => {},
    close: onClose,
    onOpenChange: (next) => {
      if (!next) onClose();
    },
  };
}

// ─── View name dialogs ───────────────────────────────────────────────────────

interface CreateViewDialogProps {
  tableSlug: string;
  open: boolean;
  onClose: () => void;
}

// Saves the table as it is now as a new named view and switches to it
function CreateViewDialog({ tableSlug, open, onClose }: CreateViewDialogProps) {
  const qc = useQueryClient();
  const loadViewState = useDataTableStore((s) => s.loadViewState);
  const form = useForm<ViewNameForm>({ resolver: zodResolver(viewNameSchema), defaultValues: { name: '' } });

  useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: createView,
    onSuccess: (view) => {
      qc.invalidateQueries({ queryKey: VIEWS_QK(tableSlug) });
      loadViewState(tableSlug, view.state, view.id, true);
      onClose();
    },
  });

  return (
    <Dialog
      handle={handleFor(open, onClose)}
      icon={Plus}
      title="New View"
      description="Save the table's filters, sort and columns as they are now under a name."
      content={(close) => (
        <Form
          form={form}
          mutation={mutation}
          className="space-y-4"
          transformSubmit={(data) => ({
            name: data.name.trim(),
            tableSlug,
            state: useDataTableStore.getState().tables[tableSlug]?.activeState ?? EMPTY_TABLE_STATE,
          })}
        >
          <TextField name="name" label="View name" placeholder="e.g. In force this month" />
          <DialogActions>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loadingText="Saving...">
              Save
            </Button>
          </DialogActions>
        </Form>
      )}
    />
  );
}

interface RenameViewDialogProps {
  tableSlug: string;
  view: TableViewRecord | null;
  onClose: () => void;
}

// Renames one of the user's views
function RenameViewDialog({ tableSlug, view, onClose }: RenameViewDialogProps) {
  const qc = useQueryClient();
  const form = useForm<ViewNameForm>({ resolver: zodResolver(viewNameSchema), defaultValues: { name: '' } });

  useEffect(() => {
    if (view) form.reset({ name: view.name });
  }, [view, form]);

  const mutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => renameView(id, name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: VIEWS_QK(tableSlug) });
      onClose();
    },
  });

  return (
    <Dialog
      handle={handleFor(view !== null, onClose)}
      icon={Pencil}
      title="Rename View"
      description={view ? `Change the name of "${view.name}".` : undefined}
      content={(close) => (
        <Form
          form={form}
          mutation={mutation}
          className="space-y-4"
          transformSubmit={(data) => ({ id: view?.id ?? '', name: data.name.trim() })}
        >
          <TextField name="name" label="View name" />
          <DialogActions>
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loadingText="Saving...">
              Rename
            </Button>
          </DialogActions>
        </Form>
      )}
    />
  );
}

// ─── Views ───────────────────────────────────────────────────────────────────

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center px-2 pt-1.5 pb-1">
      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{children}</span>
      {action && <span className="ms-auto">{action}</span>}
    </div>
  );
}

interface ViewRowProps {
  name: string;
  hint?: React.ReactNode;
  isActive: boolean;
  isDirty: boolean;
  onSelect: () => void;
  actions?: React.ReactNode;
}

// One view in the list: a tick on the one in use, a dot while it has unsaved changes, its actions at the end
function ViewRow({ name, hint, isActive, isDirty, onSelect, actions }: ViewRowProps) {
  return (
    <div
      data-active={isActive}
      className={cn(
        'group/view flex h-8 items-center gap-2 rounded-md ps-2 pe-1 transition-colors hover:bg-accent',
        isActive && 'bg-primary/10 hover:bg-primary/15',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-center gap-2 self-stretch text-start text-sm outline-none"
      >
        <Check className={cn('size-3.5 shrink-0 text-primary-ink', !isActive && 'invisible')} />
        <span className={cn('min-w-0 flex-1 truncate', isActive ? 'font-semibold' : 'font-medium')}>{name}</span>
        {isDirty && <span className="size-1.5 shrink-0 rounded-full bg-warning" title="Unsaved changes" />}
        {hint && <span className="shrink-0 text-xs text-muted-foreground">{hint}</span>}
      </button>
      {actions}
    </div>
  );
}

interface ViewsPaneProps {
  tableSlug: string;
  views: TableViewRecord[];
  // asks how to leave a view with unsaved changes for another (null: the table as built)
  onLeaveDirty: (viewId: string | null) => void;
  onCreate: () => void;
  onRename: (view: TableViewRecord) => void;
  onDelete: (view: TableViewRecord) => void;
  onSave: () => void;
  isSaving: boolean;
}

// The table's saved views: switch between them, save or discard changes to the one in use, add, rename, share and delete
function ViewsPane({ tableSlug, views, onLeaveDirty, onCreate, onRename, onDelete, onSave, isSaving }: ViewsPaneProps) {
  const qc = useQueryClient();
  const activeViewId = useDataTableStore((s) => s.tables[tableSlug]?.activeViewId ?? null);
  const activeViewState = useDataTableStore((s) => s.tables[tableSlug]?.activeViewState ?? null);
  const loadViewState = useDataTableStore((s) => s.loadViewState);
  const isViewDirty = useDataTableStore((s) => {
    const t = s.tables[tableSlug];
    return !!t?.activeViewState && !viewStatesEqual(t.activeState, t.activeViewState);
  });
  const hasChanges = useDataTableStore((s) => {
    const st = s.tables[tableSlug]?.activeState;
    if (!st) return false;
    return (
      st.filters.panel.length > 0 ||
      st.filters.context.length > 0 ||
      st.sort.length > 0 ||
      Object.keys(st.columnVisibility).length > 0 ||
      st.columnOrder.length > 0 ||
      Object.keys(st.columnSizing).length > 0 ||
      st.density !== 'normal' ||
      st.columnPinning.left.filter((c) => c !== 'select').length > 0 ||
      st.columnPinning.right.length > 0
    );
  });

  const shareMutation = useMutation({
    mutationFn: ({ id, isShared }: { id: string; isShared: boolean }) => toggleShareView(id, isShared),
    onSuccess: () => qc.invalidateQueries({ queryKey: VIEWS_QK(tableSlug) }),
  });

  // Picks a view from the list (null: the table as built); unsaved changes to the one in use ask first
  function select(viewId: string | null) {
    if (viewId === activeViewId) return;
    if (isViewDirty) {
      onLeaveDirty(viewId);
      return;
    }
    switchToView(tableSlug, views, viewId, loadViewState);
  }

  // Puts the view in use back to how it was saved
  function discard() {
    if (activeViewId && activeViewState) loadViewState(tableSlug, activeViewState, activeViewId, true);
  }

  // The actions on one of the user's own views
  function viewActions(view: TableViewRecord) {
    if (!view.isOwn) return undefined;
    return (
      <DropdownMenu
        trigger={{
          children: (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={`Actions for ${view.name}`}
              className="text-muted-foreground opacity-0 group-hover/view:opacity-100 group-data-[active=true]/view:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal />
            </Button>
          ),
        }}
        align="end"
        contentClassName="w-48"
        items={[
          { type: 'item', id: 'rename', label: 'Rename', icon: Pencil, onClick: () => onRename(view) },
          {
            type: 'item',
            id: 'share',
            label: view.isShared ? 'Make Private' : 'Share with Everyone',
            icon: view.isShared ? EyeOff : Share2,
            disabled: shareMutation.isPending,
            onClick: () => shareMutation.mutate({ id: view.id, isShared: !view.isShared }),
          },
          { type: 'separator' },
          {
            type: 'item',
            id: 'delete',
            label: 'Delete',
            icon: Trash2,
            variant: 'destructive',
            onClick: () => onDelete(view),
          },
        ]}
      />
    );
  }

  const canCreate = activeViewId ? isViewDirty : hasChanges;

  return (
    <div className="flex min-w-0 flex-col p-1.5">
      <SectionTitle>Views</SectionTitle>
      <div className="flex max-h-72 flex-col gap-px overflow-y-auto">
        <ViewRow
          name="Default"
          hint="Table as built"
          isActive={activeViewId === null}
          isDirty={false}
          onSelect={() => select(null)}
        />
        {views.map((view) => (
          <ViewRow
            key={view.id}
            name={view.name}
            hint={view.isShared ? <Users className="size-3.5" aria-label="Shared" /> : undefined}
            isActive={view.id === activeViewId}
            isDirty={view.id === activeViewId && isViewDirty}
            onSelect={() => select(view.id)}
            actions={viewActions(view)}
          />
        ))}
      </div>

      {isViewDirty && (
        <div className="mx-0.5 mt-1.5 rounded-lg border border-dashed border-warning/60 bg-warning/5 p-2">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-warning" />
            Unsaved changes
            <Button
              variant="ghost"
              size="xs"
              className="ms-auto -my-1 text-primary-ink"
              startAdornment={<Undo2 />}
              onClick={discard}
            >
              Discard
            </Button>
          </div>
          <div className="flex gap-1.5">
            <Button size="xs" isLoading={isSaving} onClick={onSave}>
              Save
            </Button>
            <Button size="xs" variant="outline" onClick={onCreate}>
              Save as New View…
            </Button>
          </div>
        </div>
      )}

      <div className="mt-auto border-t pt-1">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start font-normal"
          startAdornment={<Plus className="text-muted-foreground" />}
          disabled={!canCreate}
          disabledTip={
            activeViewId ? 'This view has no changes to save as a new one' : 'Change the filters, sort or columns first'
          }
          onClick={onCreate}
        >
          New View
        </Button>
      </div>
    </div>
  );
}

// Switches the table to a saved view, or to the table as built (null)
function switchToView(
  tableSlug: string,
  views: TableViewRecord[],
  viewId: string | null,
  loadViewState: (slug: string, state: TableState, viewId: string | null, fromUser?: boolean) => void,
) {
  if (viewId === null) {
    loadViewState(tableSlug, EMPTY_TABLE_STATE, null, true);
    return;
  }
  const view = views.find((v) => v.id === viewId);
  if (view) loadViewState(tableSlug, view.state, view.id, true);
}

// ─── Layout ──────────────────────────────────────────────────────────────────

// A column in the list: drag to reorder, pin, show or hide
function ColumnRow<TData>({ column }: { column: Column<TData, unknown> }) {
  const isPinned = column.getIsPinned();
  const isVisible = column.getIsVisible();
  const header = column.columnDef.header;
  const label = typeof header === 'string' ? header : (column.columnDef.meta?.label ?? column.id);
  return (
    <SortableItem id={column.id}>
      {({ isDragging, dragHandleProps }) => (
        <div
          className={cn(
            'flex h-8 items-center gap-1.5 rounded-md ps-1 pe-1 transition-colors hover:bg-accent',
            isDragging && 'bg-accent/60 opacity-60',
          )}
        >
          <div
            ref={dragHandleProps.ref}
            className="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 active:cursor-grabbing"
            {...dragHandleProps.attributes}
            {...dragHandleProps.listeners}
          >
            <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
            <span className={cn('truncate text-sm', !isVisible && 'text-muted-foreground')}>{label}</span>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => column.pin(isPinned ? false : 'left')}
            className={cn(isPinned ? 'text-primary-ink [&_svg]:fill-primary' : 'text-muted-foreground/60')}
            aria-label={isPinned ? `Unpin ${label}` : `Pin ${label}`}
            aria-pressed={!!isPinned}
          >
            <Pin />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => column.toggleVisibility()}
            className={cn(isVisible ? 'text-muted-foreground' : 'text-primary-ink')}
            aria-label={isVisible ? `Hide ${label}` : `Show ${label}`}
          >
            {isVisible ? <Eye /> : <EyeOff />}
          </Button>
        </div>
      )}
    </SortableItem>
  );
}

interface ResetRowProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  status: string;
  disabled: boolean;
  disabledTip: string;
  onReset: () => void;
}

// One part of the layout with what it is now and a reset back to the table's own
function ResetRow({ icon: Icon, label, status, disabled, disabledTip, onReset }: ResetRowProps) {
  return (
    <div className="flex items-center gap-2 border-t px-2 py-1.5">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="text-sm">{label}</div>
        <div className="text-xs text-muted-foreground">{status}</div>
      </div>
      <Button variant="outline" size="xs" disabled={disabled} disabledTip={disabledTip} onClick={onReset}>
        Reset
      </Button>
    </div>
  );
}

// How the view in use lays the table out: row density, the columns' order, pins and visibility, and their widths
function LayoutPane<TData>({ table, showColumns }: { table: Table<TData>; showColumns: boolean }) {
  const meta = table.options.meta;
  // getAllLeafColumns respects columnOrder — getAllColumns does NOT
  const columns = table
    .getAllLeafColumns()
    .filter((column) => typeof column.accessorFn !== 'undefined' && column.getCanHide());
  const sortableColumns = columns.map((column) => ({ id: column.id, column }));
  const resizedColumnCount = Object.keys(table.getState().columnSizing).length;
  // Columns shown or hidden against how the table starts them (meta.hidden starts a column hidden)
  const reshownCount = columns.filter((column) => column.getIsVisible() === !!column.columnDef.meta?.hidden).length;
  const hiddenCount = columns.filter((column) => !column.getIsVisible()).length;
  // Columns the user pinned; the tick column stays pinned on its own
  const { left: pinnedLeft = [], right: pinnedRight = [] } = table.getState().columnPinning;
  const pinnedCount = [...pinnedLeft, ...pinnedRight].filter((id) => id !== 'select').length;
  // A saved order that differs from the columns' definition order; an empty one is the definition order
  const definedOrder = table
    .getAllFlatColumns()
    .filter((column) => column.columns.length === 0)
    .map((column) => column.id);
  const savedOrder = table.getState().columnOrder;
  const isReordered = savedOrder.length > 0 && savedOrder.some((id, index) => id !== definedOrder[index]);

  // Writes the dragged order into the full column order, leaving the columns the list doesn't show where they are
  function reorder(reordered: { id: string; column: Column<TData, unknown> }[]) {
    const current = savedOrder.length > 0 ? savedOrder : table.getAllLeafColumns().map((c) => c.id);
    const listed = new Set(columns.map((c) => c.id));
    let index = 0;
    table.setColumnOrder(current.map((id) => (listed.has(id) ? reordered[index++].id : id)));
  }

  return (
    <div className="flex min-w-0 flex-col p-1.5">
      <SectionTitle>Row density</SectionTitle>
      <fieldset aria-label="Row density" className="m-0 mx-1 mb-1 flex min-w-0 rounded-lg border bg-muted p-0.5">
        {DENSITIES.map((density) => {
          const isOn = (meta?.density ?? 'normal') === density.value;
          return (
            <button
              key={density.value}
              type="button"
              aria-pressed={isOn}
              onClick={() => meta?.setDensity(density.value)}
              className={cn(
                'h-6 flex-1 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
                isOn && 'bg-card text-foreground shadow-xs',
              )}
            >
              {density.label}
            </button>
          );
        })}
      </fieldset>

      {showColumns && (
        <>
          <SectionTitle>Columns</SectionTitle>
          <div className="max-h-64 overflow-y-auto">
            <SortableList items={sortableColumns} onReorder={reorder}>
              {sortableColumns.map((item) => (
                <ColumnRow key={item.id} column={item.column} />
              ))}
            </SortableList>
          </div>
          {meta?.toggleLockColumnSizing && (
            <div className="mt-1 flex h-9 items-center gap-2 border-t px-2">
              <Lock className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 text-sm">Lock column sizes</span>
              <Switch
                size="sm"
                checked={meta.lockedColumnSizing ?? false}
                onCheckedChange={() => meta.toggleLockColumnSizing()}
                aria-label="Lock column sizes"
              />
            </div>
          )}
          <ResetRow
            icon={Eye}
            label="Column visibility"
            status={hiddenCount > 0 ? `${pluralize('column', hiddenCount, true)} hidden` : 'All columns shown'}
            disabled={reshownCount === 0}
            disabledTip="Columns are shown and hidden as the table starts them"
            onReset={() => table.setColumnVisibility({})}
          />
          <ResetRow
            icon={Pin}
            label="Column pins"
            status={pinnedCount > 0 ? `${pluralize('column', pinnedCount, true)} pinned` : 'No columns pinned'}
            disabled={pinnedCount === 0}
            disabledTip="No column has been pinned"
            onReset={() => table.setColumnPinning({ left: pinnedLeft.includes('select') ? ['select'] : [], right: [] })}
          />
          <ResetRow
            icon={MoveHorizontal}
            label="Column widths"
            status={
              resizedColumnCount > 0 ? `${pluralize('column', resizedColumnCount, true)} resized` : 'Default widths'
            }
            disabled={resizedColumnCount === 0 || !!meta?.lockedColumnSizing}
            disabledTip={
              meta?.lockedColumnSizing ? 'Turn off Lock column sizes to reset widths' : 'No column has been resized'
            }
            onReset={() => table.resetColumnSizing(true)}
          />
          <ResetRow
            icon={ArrowUpDown}
            label="Column order"
            status={isReordered ? 'Reordered' : 'Default order'}
            disabled={!isReordered}
            disabledTip="Columns are in their default order"
            onReset={() => table.resetColumnOrder(true)}
          />
        </>
      )}
    </div>
  );
}

// ─── Menu ────────────────────────────────────────────────────────────────────

interface DataTableViewMenuProps<TData> {
  table: Table<TData>;
  // the table's saved views, when it keeps any
  viewsSlug?: string;
  // the columns can be reordered, pinned and hidden
  showColumns: boolean;
}

// The table's View menu: its button names the view in use (a dot while it has unsaved changes); it opens on the saved
// views beside the layout of the one in use. Its dialogs live outside the menu, which closes as they open
export function DataTableViewMenu<TData>({ table, viewsSlug, showColumns }: DataTableViewMenuProps<TData>) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<TableViewRecord | null>(null);
  // the view to go to once the unsaved changes are dealt with (null: the table as built)
  const [leavingFor, setLeavingFor] = useState<string | null | undefined>(undefined);
  const createDialog = useDialog();
  const dirtyGuard = useDialog({ onClose: () => setLeavingFor(undefined) });
  const { data: views = [] } = useQuery({
    queryKey: VIEWS_QK(viewsSlug ?? ''),
    queryFn: () => fetchViews(viewsSlug ?? ''),
    enabled: !!viewsSlug,
  });
  const activeViewId = useDataTableStore((s) => (viewsSlug ? (s.tables[viewsSlug]?.activeViewId ?? null) : null));
  const setActiveViewState = useDataTableStore((s) => s.setActiveViewState);
  const syncActiveViewState = useDataTableStore((s) => s.syncActiveViewState);
  const loadViewState = useDataTableStore((s) => s.loadViewState);
  const isViewDirty = useDataTableStore((s) => {
    const t = viewsSlug ? s.tables[viewsSlug] : undefined;
    return !!t?.activeViewState && !viewStatesEqual(t.activeState, t.activeViewState);
  });
  const activeView = views.find((view) => view.id === activeViewId);

  // After a reload the view in use has no saved copy to compare with until the views load: set it once from them
  useEffect(() => {
    if (!viewsSlug || !activeViewId || views.length === 0) return;
    if (useDataTableStore.getState().tables[viewsSlug]?.activeViewState) return;
    const view = views.find((v) => v.id === activeViewId);
    if (view) setActiveViewState(viewsSlug, view.state);
  }, [views, activeViewId, viewsSlug, setActiveViewState]);

  const saveMutation = useMutation({
    mutationFn: ({ id, state }: { id: string; state: TableState }) => updateView(id, state),
    onSuccess: () => {
      if (viewsSlug) syncActiveViewState(viewsSlug);
      qc.invalidateQueries({ queryKey: VIEWS_QK(viewsSlug ?? '') });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteView,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: VIEWS_QK(viewsSlug ?? '') });
      if (viewsSlug && activeViewId === id) loadViewState(viewsSlug, EMPTY_TABLE_STATE, null, true);
    },
  });

  // Saves the table as it is now over the view in use
  function save(then?: () => void) {
    const state = viewsSlug ? useDataTableStore.getState().tables[viewsSlug]?.activeState : undefined;
    if (!activeViewId || !state) return;
    saveMutation.mutate({ id: activeViewId, state }, { onSuccess: then });
  }

  // Switches to a view from the keyboard (null: the table as built); unsaved changes to the one in use ask first
  function goTo(viewId: string | null) {
    if (!viewsSlug || viewId === activeViewId) return;
    if (isViewDirty) {
      setLeavingFor(viewId);
      dirtyGuard.open();
      return;
    }
    switchToView(viewsSlug, views, viewId, loadViewState);
  }

  useTableShortcuts([
    { combos: ['v'], label: 'Open the View menu', group: 'Views', run: () => setOpen((current) => !current) },
    ...(viewsSlug
      ? [
          { combos: ['alt+0'], label: 'Default', group: 'Views' as const, run: () => goTo(null) },
          ...views.slice(0, 9).map((view, index) => ({
            combos: [`alt+${index + 1}`],
            label: view.name,
            group: 'Views' as const,
            run: () => goTo(view.id),
          })),
        ]
      : []),
  ]);

  // Goes on to the view picked before the unsaved-changes question
  function leave() {
    const target = leavingFor;
    dirtyGuard.close();
    if (viewsSlug && target !== undefined) switchToView(viewsSlug, views, target, loadViewState);
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant={open ? 'secondary' : 'outline'}
            size="sm"
            aria-label={activeView ? `View: ${activeView.name}` : 'View'}
            aria-keyshortcuts="v"
            className={cn('h-8 gap-1.5', activeView ? 'max-w-56 px-2.5' : 'w-8 p-0')}
          >
            <Settings2 className="size-4 shrink-0" />
            {activeView && <span className="min-w-0 truncate">{activeView.name}</span>}
            {activeView && isViewDirty && <span className="size-1.5 shrink-0 rounded-full bg-warning" />}
            {activeView && <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className={cn('overflow-hidden p-0', viewsSlug ? 'w-136' : 'w-72')}
          // the keyboard lands on the view in use (else the first control); ↑ / ↓ move through the menu
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            const content = event.currentTarget as HTMLElement;
            (content.querySelector<HTMLElement>('[aria-current="true"]') ?? focusablesIn(content)[0])?.focus();
          }}
          onKeyDown={moveFocusWithArrows}
        >
          <div className={cn('grid', viewsSlug && 'grid-cols-[15rem_1fr]')}>
            {viewsSlug && (
              <ViewsPane
                tableSlug={viewsSlug}
                views={views}
                isSaving={saveMutation.isPending}
                onSave={() => save()}
                onLeaveDirty={(viewId) => {
                  setOpen(false);
                  setLeavingFor(viewId);
                  dirtyGuard.open();
                }}
                onCreate={() => {
                  setOpen(false);
                  createDialog.open();
                }}
                onRename={(view) => {
                  setOpen(false);
                  setRenaming(view);
                }}
                onDelete={async (view) => {
                  setOpen(false);
                  const confirmed = await confirm({
                    title: `Delete "${view.name}"?`,
                    description: 'This view will be permanently removed.',
                    confirmLabel: 'Delete',
                    variant: 'destructive',
                  });
                  if (confirmed) deleteMutation.mutate(view.id);
                }}
              />
            )}
            <div className={cn(viewsSlug && 'border-s bg-muted/40')}>
              <LayoutPane table={table} showColumns={showColumns} />
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {viewsSlug && (
        <>
          <CreateViewDialog tableSlug={viewsSlug} open={createDialog.isOpen} onClose={createDialog.close} />
          <RenameViewDialog tableSlug={viewsSlug} view={renaming} onClose={() => setRenaming(null)} />
          <Dialog
            handle={dirtyGuard}
            icon={TriangleAlert}
            iconVariant="warning"
            title="Unsaved Changes"
            description="This view has unsaved changes. What would you like to do?"
          >
            <div className="flex w-full justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  dirtyGuard.close();
                  createDialog.open();
                }}
              >
                Save as New View
              </Button>
              <Button variant="outline" onClick={leave}>
                Discard
              </Button>
              <Button isLoading={saveMutation.isPending} onClick={() => save(leave)}>
                Save View
              </Button>
            </div>
          </Dialog>
        </>
      )}
    </>
  );
}

DataTableViewMenu.displayName = 'DataTableViewMenu';
