import type { Row, Table } from '@tanstack/react-table';
import { Keyboard } from 'lucide-react';
import { useRef } from 'react';
import { Kbd } from '../../../../shadcn/shadcnKbd/kbd';
import { cn } from '../../../../shadcn/utils';
import { useDialog } from '../../../hooks/useDialog';
import {
  comboKeys,
  type TableShortcut,
  type TableShortcutGroup,
  useTableShortcutList,
  useTableShortcuts,
} from '../../../utils/tableShortcuts';
import { Dialog } from '../../Dialog';
import type { RowShortcutTarget } from '../rowShortcuts';
import type { DataTableSelection } from '../types';

const GROUPS: TableShortcutGroup[] = ['Rows', 'Selection', 'Table', 'Views'];

interface DataTableKeyboardProps<TData> {
  table: Table<TData>;
  selection: DataTableSelection<TData>;
  refetch?: () => void;
  // the highlighted row, moved by the arrows; null when none is
  activeRowId: string | null;
  setActiveRowId: (rowId: string | null) => void;
  // the row actions each row offers, by row id
  rowTargets: Map<string, () => RowShortcutTarget | null>;
  filters?: { toggle: () => void; enabled: boolean };
  // opens the first context control, when the table has a context bar
  openContext?: () => void;
}

// The table's own shortcuts — moving the highlighted row and acting on it, ticking rows, filters, pages and refresh —
// and the sheet "?" opens listing every shortcut the table has on
export function DataTableKeyboard<TData>({
  table,
  selection,
  refetch,
  activeRowId,
  setActiveRowId,
  rowTargets,
  filters,
  openContext,
}: DataTableKeyboardProps<TData>) {
  const sheet = useDialog();
  // the last row ticked from the keyboard, where Shift+X ranges from
  const anchorRef = useRef<string | null>(null);
  const rows = table.getRowModel().rows;
  const activeIndex = activeRowId ? rows.findIndex((row) => row.id === activeRowId) : -1;
  const activeRow: Row<TData> | undefined = rows[activeIndex];
  const selectable = !!table.options.enableRowSelection;

  // Highlights the row `step` rows away (the first or last when none is highlighted)
  function move(step: 1 | -1) {
    if (rows.length === 0) return;
    // leaving a row's buttons for another row hands the keyboard back to the table
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.closest('[data-row-id]')) focused.blur();
    const next =
      activeIndex < 0 ? (step > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, activeIndex + step));
    setActiveRowId(rows[next].id);
  }

  const target = () => (activeRow ? (rowTargets.get(activeRow.id)?.() ?? null) : null);
  // what the highlighted row's actions offer, read as it renders so the sheet shows only what that row can do
  const activeTarget = target();

  // Ticks or unticks the highlighted row; with `range`, every row from the last one ticked takes its new state
  function tick(range: boolean) {
    if (!activeRow?.getCanSelect()) return;
    const value = !activeRow.getIsSelected();
    const anchorIndex = anchorRef.current ? rows.findIndex((row) => row.id === anchorRef.current) : -1;
    if (range && anchorIndex >= 0) {
      const [from, to] = anchorIndex < activeIndex ? [anchorIndex, activeIndex] : [activeIndex, anchorIndex];
      const updates = Object.fromEntries(
        rows
          .slice(from, to + 1)
          .filter((row) => row.getCanSelect())
          .map((row) => [row.id, value]),
      );
      table.setRowSelection((previous) => {
        const next = { ...previous };
        for (const [id, on] of Object.entries(updates)) {
          if (on) next[id] = true;
          else delete next[id];
        }
        return next;
      });
    } else {
      activeRow.toggleSelected(value);
    }
    anchorRef.current = activeRow.id;
  }

  const shortcuts: TableShortcut[] = [
    { combos: ['arrowdown', 'j'], label: 'Next row', group: 'Rows', run: () => move(1), enabled: rows.length > 0 },
    { combos: ['arrowup', 'k'], label: 'Previous row', group: 'Rows', run: () => move(-1), enabled: rows.length > 0 },
    {
      combos: ['enter'],
      label: 'Open the row',
      group: 'Rows',
      run: () => {
        const actions = target();
        if (actions?.view) actions.view();
        else actions?.focusActions();
      },
      enabled: !!activeRow,
    },
    {
      combos: ['.'],
      label: "Go to the row's action buttons",
      group: 'Rows',
      run: () => target()?.focusActions(),
      enabled: !!activeRow,
    },
    {
      combos: ['e'],
      label: 'Edit the row',
      group: 'Rows',
      run: () => target()?.edit?.(),
      enabled: !!activeTarget?.edit,
    },
    {
      combos: ['delete', 'backspace'],
      label: 'Delete the row (asks first)',
      group: 'Rows',
      run: () => target()?.remove?.(),
      enabled: !!activeTarget?.remove,
    },
    {
      combos: ['x', 'space'],
      label: 'Tick or untick the row',
      group: 'Selection',
      run: () => tick(false),
      enabled: !!activeRow,
      hidden: !selectable,
    },
    {
      combos: ['shift+x'],
      label: 'Tick every row from the last one ticked',
      group: 'Selection',
      run: () => tick(true),
      enabled: !!activeRow,
      hidden: !selectable,
    },
    {
      combos: ['mod+a'],
      label: 'Tick every row on the page',
      group: 'Selection',
      run: () => table.toggleAllPageRowsSelected(true),
      enabled: rows.length > 0,
      hidden: !selectable,
    },
    {
      combos: ['escape'],
      label: selectable ? 'Clear the selection, else the highlighted row' : 'Clear the highlighted row',
      group: 'Selection',
      run: () => {
        if (selection.count > 0) selection.clear();
        else setActiveRowId(null);
      },
      enabled: selection.count > 0 || !!activeRow,
    },
    {
      combos: ['f'],
      label: 'Open or close the filters',
      group: 'Table',
      run: () => filters?.toggle(),
      enabled: !!filters?.enabled,
      hidden: !filters,
    },
    {
      combos: ['c'],
      label: 'Change the context (Tab for the next one)',
      group: 'Table',
      run: () => openContext?.(),
      hidden: !openContext,
    },
    {
      combos: ['['],
      label: 'Previous page',
      group: 'Table',
      run: () => table.previousPage(),
      enabled: table.getCanPreviousPage(),
    },
    {
      combos: [']'],
      label: 'Next page',
      group: 'Table',
      run: () => table.nextPage(),
      enabled: table.getCanNextPage(),
    },
    {
      combos: ['r'],
      label: 'Refresh',
      group: 'Table',
      run: () => refetch?.(),
      hidden: !refetch,
    },
    { combos: ['?'], label: 'Keyboard shortcuts', group: 'Table', run: sheet.open },
  ];
  useTableShortcuts(shortcuts);

  const list = useTableShortcutList();

  return (
    <Dialog
      handle={sheet}
      icon={Keyboard}
      title="Keyboard Shortcuts"
      description="These keys work on the table you're using, but not while you type in a field. Faded ones don't apply right now."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {GROUPS.map((group) => {
          const inGroup = list.filter((shortcut) => shortcut.group === group);
          if (inGroup.length === 0) return null;
          return (
            <section key={group} className="space-y-1.5">
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{group}</h3>
              <ul className="space-y-1">
                {inGroup.map((shortcut) => (
                  <li
                    key={`${shortcut.combos.join()}-${shortcut.label}`}
                    className={cn('flex items-center gap-3 text-sm', shortcut.enabled === false && 'opacity-50')}
                  >
                    <span className="min-w-0 flex-1">{shortcut.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {shortcut.combos.map((combo, index) => (
                        <span key={combo} className="flex items-center gap-1">
                          {index > 0 && <span className="text-xs text-muted-foreground">or</span>}
                          {comboKeys(combo).map((key) => (
                            <Kbd key={key}>{key}</Kbd>
                          ))}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Dialog>
  );
}
