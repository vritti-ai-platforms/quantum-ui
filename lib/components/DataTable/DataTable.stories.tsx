import type { Meta, StoryObj } from '@storybook/react';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, FileX2, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { FilterCondition } from '../../types/conditions';
import { EMPTY_TABLE_STATE } from '../../types/table-state';
import { filter } from '../../utils/filter';
import { isoTodayDate } from '../../utils/timezone';
import { Button } from '../Button';
import { ConfirmHost } from '../ConfirmHost';
import { DateFilter } from '../Date';
import { DateRangeFilter } from '../DateRange';
import { PageHeader } from '../PageHeader';
import { SelectFilter } from '../Select';
import { ValueFilter } from '../ValueFilter';
import { getDragHandleColumn } from './components/DataTableRowReorder';
import { RowActions } from './components/RowActions';
import { DataTable } from './DataTable';
import { useDataTable } from './hooks/useDataTable';
import { useDataTableStore } from './store/store';
import { type DataTableProps, MoveTypeValues, type RowMove } from './types';
import { getSelectionColumn } from './utils';

// ─── Sample data ───

interface Payment {
  id: string;
  amount: number;
  status: 'pending' | 'processing' | 'success' | 'failed';
  email: string;
}

const sampleData: Payment[] = [
  { id: 'pay_001', amount: 316, status: 'success', email: 'alice@example.com' },
  { id: 'pay_002', amount: 242, status: 'success', email: 'bob@example.com' },
  { id: 'pay_003', amount: 837, status: 'processing', email: 'carol@example.com' },
  { id: 'pay_004', amount: 874, status: 'success', email: 'dave@example.com' },
  { id: 'pay_005', amount: 721, status: 'failed', email: 'eve@example.com' },
  { id: 'pay_006', amount: 190, status: 'pending', email: 'frank@example.com' },
  { id: 'pay_007', amount: 450, status: 'success', email: 'grace@example.com' },
  { id: 'pay_008', amount: 125, status: 'processing', email: 'henry@example.com' },
  { id: 'pay_009', amount: 560, status: 'success', email: 'iris@example.com' },
  { id: 'pay_010', amount: 333, status: 'pending', email: 'jack@example.com' },
  { id: 'pay_011', amount: 150, status: 'failed', email: 'kate@example.com' },
  { id: 'pay_012', amount: 999, status: 'success', email: 'leo@example.com' },
];

const columns: ColumnDef<Payment, unknown>[] = [
  { accessorKey: 'id', header: 'ID', enableSorting: false },
  { accessorKey: 'email', header: 'Email' },
  { accessorKey: 'status', header: 'Status' },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => {
      const amount = Number.parseFloat(row.getValue('amount'));
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    },
  },
];

const selectionColumns: ColumnDef<Payment, unknown>[] = [getSelectionColumn<Payment>(), ...columns];

// ─── Story wrappers ───

function DefaultStory() {
  const table = useDataTable({
    columns,
    slug: 'story-default',
    label: 'Payments',
    query: { data: { result: sampleData, count: sampleData.length } },
  });
  return <DataTable table={table} />;
}

function WithSelectionStory() {
  const table = useDataTable({
    columns: selectionColumns,
    slug: 'story-selection',
    label: 'Payments',
    query: { data: { result: sampleData, count: sampleData.length } },
  });
  return (
    <DataTable
      table={table}
      selectActions={(rows) => (
        <Button
          variant="destructive"
          size="sm"
          onClick={() =>
            console.log(
              'Delete',
              rows.map((r) => r.original.id),
            )
          }
        >
          <Trash2 className="h-4 w-4 mr-1" />
          Delete {rows.length} item{rows.length !== 1 ? 's' : ''}
        </Button>
      )}
    />
  );
}

function EmptyStateStory() {
  const table = useDataTable({
    columns,
    slug: 'story-empty',
    label: 'Payments',
    query: { data: { result: [] as Payment[], count: 0 } },
    enableRowSelection: false,
  });
  return (
    <DataTable
      table={table}
      emptyStateConfig={{
        icon: FileX2,
        title: 'No payments found',
        description: 'There are no payments matching your criteria.',
        action: <Button size="sm">Create payment</Button>,
      }}
    />
  );
}

function LoadingStory() {
  const table = useDataTable({ columns, slug: 'story-loading', label: 'Payments', query: { isLoading: true } });
  return <DataTable table={table} />;
}

function CustomPaginationStory() {
  const table = useDataTable({
    columns,
    slug: 'story-pagination',
    label: 'Payments',
    query: { data: { result: sampleData, count: sampleData.length } },
  });
  return <DataTable table={table} />;
}

// Two header rows: "Customer" spans Email, "Payment" spans Status and Amount; ID has no group above it
const groupedColumns: ColumnDef<Payment, unknown>[] = [
  { accessorKey: 'id', header: 'ID', enableSorting: false },
  {
    id: 'customer',
    header: 'Customer',
    columns: [{ accessorKey: 'email', header: 'Email', size: 260, meta: { grow: true } }],
  },
  {
    id: 'payment',
    header: 'Payment',
    columns: [
      { accessorKey: 'status', header: 'Status', size: 110 },
      {
        accessorKey: 'amount',
        header: 'Amount',
        size: 110,
        cell: ({ row }) =>
          new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(row.getValue('amount')),
      },
    ],
  },
];

function GroupedHeadersStory() {
  const slug = 'story-grouped-headers';
  const table = useDataTable({
    columns: [getSelectionColumn<Payment>(), ...groupedColumns],
    slug,
    label: 'Payments',
    query: { data: useStoryServerState(slug) },
    enableRowSelection: true,
  });
  return <DataTable table={table} />;
}

// ─── Meta ───

const meta: Meta<typeof DataTable> = {
  title: 'Components/DataTable',
  component: DataTable,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<DataTableProps<Payment>>;

export const Default: Story = {
  render: () => <DefaultStory />,
};

export const WithSelection: Story = {
  render: () => <WithSelectionStory />,
};

export const EmptyState: Story = {
  render: () => <EmptyStateStory />,
};

export const GroupedHeaders: Story = {
  render: () => <GroupedHeadersStory />,
};

export const Loading: Story = {
  render: () => <LoadingStory />,
};

export const CustomPagination: Story = {
  render: () => <CustomPaginationStory />,
};

// ─── Scroll behaviour (tall + wide + actions) ───
// Verifies: (1) vertical scrollbar starts BELOW the header, (2) header columns stay aligned with the
// body while horizontal-scrolling, (3) the actions column stays pinned on the right in header + body.

const tallData: Payment[] = Array.from({ length: 60 }, (_, i) => ({
  id: `pay_${String(i + 1).padStart(3, '0')}`,
  amount: Math.round(100 + Math.random() * 900),
  status: (['pending', 'processing', 'success', 'failed'] as const)[i % 4],
  email: `user${i + 1}@really-long-example-domain-to-force-width.com`,
}));

const wideColumns: ColumnDef<Payment, unknown>[] = [
  { accessorKey: 'id', header: 'Payment ID', size: 220, enableSorting: false },
  { accessorKey: 'email', header: 'Customer Email Address', size: 360 },
  { accessorKey: 'status', header: 'Payment Status', size: 220 },
  {
    accessorKey: 'amount',
    header: 'Amount Charged (USD)',
    size: 240,
    cell: ({ row }) => {
      const amount = Number.parseFloat(row.getValue('amount'));
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    },
  },
  {
    id: 'actions',
    header: '',
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => (
      <RowActions
        actions={[
          { id: 'view', icon: Eye, label: 'View', onClick: () => console.log('view', row.original.id) },
          { id: 'edit', icon: Pencil, label: 'Edit', onClick: () => console.log('edit', row.original.id) },
          {
            id: 'delete',
            icon: Trash2,
            label: 'Delete',
            variant: 'destructive',
            onClick: () => console.log('delete', row.original.id),
          },
        ]}
      />
    ),
  },
];

function ScrollBehaviorStory() {
  const scrollTable = useDataTable({
    columns: wideColumns,
    slug: 'story-scroll',
    label: 'Payments',
    query: { data: { result: tallData, count: tallData.length } },
  });
  return <DataTable table={scrollTable} mode="page" enableViews={false} />;
}

export const ScrollBehavior: Story = {
  render: () => <ScrollBehaviorStory />,
};

// Only pending payments have actions: the others show no frosted patch, so the column scrolled under it stays readable
const someActionsColumns: ColumnDef<Payment, unknown>[] = [
  ...wideColumns.slice(0, -1),
  {
    id: 'actions',
    header: '',
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => (
      <RowActions
        actions={[
          { id: 'edit', icon: Pencil, label: 'Edit', hidden: row.original.status !== 'pending', onClick: () => {} },
        ]}
      />
    ),
  },
];

function RowsWithoutActionsStory() {
  const someActionsTable = useDataTable({
    columns: someActionsColumns,
    slug: 'story-some-actions',
    label: 'Payments',
    query: { data: { result: tallData, count: tallData.length } },
  });
  return <DataTable table={someActionsTable} mode="page" enableViews={false} />;
}

export const RowsWithoutActions: Story = {
  render: () => <RowsWithoutActionsStory />,
};

// mode="fill" sizes from its parent: the table takes the 480px box, the body scrolls inside, pagination sits at the foot
function FillModeStory() {
  const fillTable = useDataTable({
    columns: wideColumns,
    slug: 'story-fill',
    label: 'Payments',
    query: { data: { result: tallData, count: tallData.length } },
  });
  return (
    <div className="flex h-[480px] flex-col rounded-xl border p-4">
      <DataTable table={fillTable} mode="fill" enableViews={false} />
    </div>
  );
}

export const FillMode: Story = {
  render: () => <FillModeStory />,
};

// mode="stepper" measures where the table box starts and ends it 24px above the window's bottom: collapsing the
// header's step bar gives the rows the room it frees, with no fixed offset to keep in step
function StepperModeStory() {
  const stepperTable = useDataTable({
    columns: wideColumns,
    slug: 'story-stepper',
    label: 'Payments',
    query: { data: { result: tallData, count: tallData.length } },
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="SO-1001"
        description="Online · Placed 10 Dec"
        stepper={{
          steps: ['Unfulfilled', 'Packing', 'Shipment pending', 'Fulfilled'].map((label) => ({
            label,
            icon: <Eye className="size-4" />,
          })),
          currentStep: 2,
        }}
      />
      <DataTable table={stepperTable} mode="stepper" enableViews={false} />
    </div>
  );
}

export const StepperMode: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <StepperModeStory />,
};

// ─── Live filters + context bar ───
// The same SelectFilter is a panel filter in the first table and a context in the second (only the JSX moves and
// `mode="context"` is added). Filters apply as they change (no Apply button). Both halves have page defaults, and the
// "As of" date resets to today each time the table opens (`resetOnOpen`).

const statusOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
];

// Stands in for the server's WHERE: applies equals / isAnyOf / contains conditions to the sample rows
function applyConditions(rows: Payment[], conditions: FilterCondition[]): Payment[] {
  return rows.filter((row) =>
    conditions.every((c) => {
      const cell = String(row[c.field as keyof Payment]);
      if (c.operator === 'equals') return cell === String(c.value);
      if (c.operator === 'isAnyOf') return Array.isArray(c.value) && c.value.includes(cell);
      if (c.operator === 'contains') return cell.includes(String(c.value));
      return true;
    }),
  );
}

// Simulates the table endpoint: rows filtered by both halves of the stored filters, echoing the state it used
function useStoryServerState(slug: string) {
  const state = useDataTableStore((s) => s.tables[slug]?.activeState ?? EMPTY_TABLE_STATE);
  const rowConditions = state.filters.context.filter((c) => c.field !== 'asOf');
  const result = applyConditions(sampleData, [...state.filters.panel, ...rowConditions]);
  return { result, count: result.length, state, activeViewId: null };
}

const statusFilter = (mode?: 'context') => (
  <SelectFilter key="status" name="status" label="Status" options={statusOptions} mode={mode} />
);

function StatusAsFilterTable() {
  const slug = 'story-live-filter';
  const table = useDataTable({
    columns,
    slug,
    label: 'Payments',
    query: { data: useStoryServerState(slug) },
  });
  return (
    <DataTable
      table={table}
      mode="compact"
      enableViews={false}
      filters={[
        statusFilter(),
        <ValueFilter key="email" name="email" label="Email" fieldType="string" />,
        <SelectFilter
          key="id"
          name="id"
          label="Payment"
          options={sampleData.map((p) => ({ value: p.id, label: p.id }))}
          multiple
        />,
      ]}
    />
  );
}

function StatusAsContextTable() {
  const slug = 'story-live-context';
  const table = useDataTable({
    columns,
    slug,
    label: 'Payments',
    query: { data: useStoryServerState(slug) },
    defaultContext: [filter('status').equals('pending'), filter('asOf').equals(isoTodayDate(null))],
    resetOnOpen: ['asOf'],
  });
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        Context status: {table.contextValue('status') ?? 'none'} · as of: {table.contextValue('asOf') ?? 'none'}
      </p>
      <DataTable
        table={table}
        mode="compact"
        enableViews={false}
        contextBar={
          <>
            {statusFilter('context')}
            <DateFilter name="asOf" label="As of" mode="context" />
          </>
        }
        filters={[<ValueFilter key="email" name="email" label="Email" fieldType="string" />]}
      />
    </div>
  );
}

// Unmounts and remounts the context table, as leaving and coming back to a page does: its saved state is shown again,
// except the "As of" day, which opens on today
function ReopenableContextTable() {
  const [opening, setOpening] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" size="sm" className="self-start" onClick={() => setOpening((n) => n + 1)}>
        Reopen table
      </Button>
      <StatusAsContextTable key={opening} />
    </div>
  );
}

export const LiveFiltersAndContext: Story = {
  render: () => (
    <div className="flex flex-col gap-8">
      <StatusAsFilterTable />
      <ReopenableContextTable />
    </div>
  ),
};

// ─── Flush column ───
// meta.flush drops a cell's padding and centring wrapper, so a cell drawing across its whole width lines up with a
// header that fills its cell the same way (absolute inset-0): each bar ends at its amount on the scale above it.

const SCALE_MAX = 1000;
const SCALE_TICKS = [0, 250, 500, 750];

const flushColumns: ColumnDef<Payment, unknown>[] = [
  { accessorKey: 'id', header: 'ID', enableSorting: false, size: 120 },
  { accessorKey: 'email', header: 'Email', size: 220 },
  {
    id: 'amountBar',
    header: () => (
      <div className="absolute inset-0">
        {SCALE_TICKS.map((tick) => (
          <span
            key={tick}
            className="absolute top-1/2 -translate-y-1/2 border-l border-border pl-1 text-xs text-muted-foreground"
            style={{ left: `${(tick / SCALE_MAX) * 100}%` }}
          >
            {tick}
          </span>
        ))}
      </div>
    ),
    cell: ({ row }) => (
      <div className="relative h-10">
        <div
          className="absolute inset-y-2.5 left-0 rounded-r-sm bg-primary"
          style={{ width: `${(row.original.amount / SCALE_MAX) * 100}%` }}
        />
      </div>
    ),
    meta: { grow: true, flush: true, label: 'Amount' },
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: 360,
  },
];

function FlushColumnStory() {
  const table = useDataTable({
    columns: flushColumns,
    slug: 'story-flush',
    label: 'Payments',
    query: { data: { result: sampleData, count: sampleData.length } },
    enableRowSelection: false,
  });
  return <DataTable table={table} enableViews={false} />;
}

export const FlushColumn: Story = {
  render: () => <FlushColumnStory />,
};

// ─── Row reorder ───
// getDragHandleColumn + rowReorder: drag a row by its grip (or focus the grip, space, arrows, space). Each drop is
// reported once as { id, anchorId, type: 'BEFORE' | 'AFTER' } — what a page sends to the server, which re-reads the list. A row
// canMove refuses has no grip; disabledReason (here: while sorted by name) disables every grip with that tip.

interface Supplier {
  id: string;
  name: string;
  blocked?: boolean;
}

const supplierRows: Supplier[] = [
  { id: 's1', name: 'Agro Spice Traders' },
  { id: 's2', name: 'Bharat Foods' },
  { id: 's3', name: 'Coastal Imports' },
  { id: 's4', name: 'Ganga Wholesale', blocked: true },
  { id: 's5', name: 'Fresh Harvest Co' },
  { id: 's6', name: 'Indus Traders' },
];

const supplierColumns: ColumnDef<Supplier, unknown>[] = [
  getDragHandleColumn<Supplier>(),
  { accessorKey: 'name', header: 'Supplier', enableSorting: false },
  {
    id: 'state',
    header: 'Rule',
    enableSorting: false,
    cell: ({ row }) => (row.original.blocked ? 'Blocked' : 'Allowed'),
  },
];

function RowReorderStory() {
  const [rows, setRows] = useState(supplierRows);
  const [byName, setByName] = useState(false);
  const [lastMove, setLastMove] = useState<RowMove | null>(null);
  const shown = byName ? [...rows].sort((a, b) => a.name.localeCompare(b.name)) : rows;
  const table = useDataTable({
    columns: supplierColumns,
    slug: 'story-row-reorder',
    label: 'Suppliers',
    query: { data: { result: shown, count: shown.length } },
    enableRowSelection: false,
  });

  // Stands in for the server: puts the row next to its anchor in the whole list
  const applyMove = (move: RowMove) => {
    setLastMove(move);
    setRows((current) => {
      const moved = current.find((row) => row.id === move.id);
      const rest = current.filter((row) => row.id !== move.id);
      if (!moved) return current;
      const anchor = rest.findIndex((row) => row.id === move.anchorId);
      rest.splice(move.type === MoveTypeValues.AFTER ? anchor + 1 : anchor, 0, moved);
      return rest;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-sm">
        <Button size="sm" variant="outline" onClick={() => setByName((value) => !value)}>
          {byName ? 'Sort by order' : 'Sort by name'}
        </Button>
        <span className="text-muted-foreground">Last move: {lastMove ? JSON.stringify(lastMove) : 'none yet'}</span>
      </div>
      <div className="h-[420px]">
        <DataTable
          table={table}
          mode="fill"
          enableViews={false}
          rowReorder={{
            onMove: applyMove,
            disabledReason: byName ? 'Sort by order to drag rows' : undefined,
            canMove: (row) => !row.blocked,
          }}
        />
      </div>
    </div>
  );
}

export const RowReorder: Story = {
  render: () => <RowReorderStory />,
};

// ─── Keyboard shortcuts ───

const shortcutColumns: ColumnDef<Payment, unknown>[] = [getSelectionColumn<Payment>(), ...wideColumns];

// Every DataTable answers keys while it's the table in use: ↑/↓ (J/K) highlight a row, Enter runs its View action, "."
// opens its actions, X/Space ticks it, F filters, [ / ] pages, R refreshes, N presses the Add button, ? lists them all
function KeyboardShortcutsStory() {
  const [log, setLog] = useState('Press ? for the shortcut sheet');
  const table = useDataTable({
    columns: shortcutColumns,
    slug: 'story-shortcuts',
    label: 'Payments',
    query: { data: { result: tallData, count: tallData.length }, refetch: () => setLog('Refreshed') },
  });
  return (
    <div className="space-y-2">
      <ConfirmHost />
      <p className="text-sm text-muted-foreground">{log}</p>
      <DataTable
        table={table}
        mode="page"
        enableViews={false}
        searchConfig={{ columns: [{ id: 'email', label: 'Email' }] }}
        contextBar={
          <>
            {statusFilter('context')}
            <DateFilter name="asOf" label="As of" mode="context" />
          </>
        }
        filters={[
          <DateRangeFilter key="paidOn" name="paidOn" label="Paid on" />,
          <ValueFilter key="email" name="email" label="Email" fieldType="string" />,
          <SelectFilter
            key="id"
            name="id"
            label="Payment"
            options={sampleData.map((p) => ({ value: p.id, label: p.id }))}
            multiple
          />,
        ]}
        toolbarActions={{
          actions: (
            <Button size="sm" shortcut="n" onClick={() => setLog('Add Payment pressed')}>
              Add Payment
            </Button>
          ),
        }}
      />
    </div>
  );
}

export const KeyboardShortcuts: Story = {
  render: () => <KeyboardShortcutsStory />,
};
