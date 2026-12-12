import type { Meta, StoryObj } from '@storybook/react';
import { Ban, Star } from 'lucide-react';
import { useState } from 'react';
import { DataTable, getDragHandleColumn, useDataTable } from '../DataTable';
import type { ColumnDef } from '../DataTable/types';
import type { TimelinePeriod } from './geometry';
import { periodText, TimelineAxis, type TimelineSegment, TimelineTrack } from './Timeline';
import { TimelineWindowControls, useTimelineWindow } from './TimelineWindowControls';
import { timelineColumn, timelineWindowCondition } from './timelineColumn';

const meta: Meta = {
  title: 'Components/Timeline',
  parameters: { layout: 'padded' },
};
export default meta;

const TODAY = '2026-12-12';

interface SupplierRow {
  id: string;
  name: string;
  code: string;
  segments: TimelineSegment[];
}

const star = <Star className="fill-current" />;
const ban = <Ban />;

// A sourcing rules page's rows: positions already worked out per period by the page (api-sdk orderOn / positionOn)
const suppliers: SupplierRow[] = [
  {
    id: 'A',
    name: 'Agro Spice Traders',
    code: 'agro-spice',
    segments: [
      {
        id: 'a1',
        from: null,
        to: '2026-12-31',
        label: '#1 · preferred',
        shortLabel: '#1',
        tone: 'primary',
        icon: star,
      },
      { id: 'a2', from: '2027-01-01', to: '2027-01-31', label: '#2', tone: 'primary-muted' },
      {
        id: 'a3',
        from: '2027-02-01',
        to: null,
        label: '#1 · preferred',
        shortLabel: '#1',
        tone: 'primary',
        icon: star,
      },
    ],
  },
  {
    id: 'B',
    name: 'Bharat Foods',
    code: 'bharat-foods',
    segments: [
      { id: 'b1', from: null, to: '2026-12-31', label: '#2', tone: 'primary-muted' },
      {
        id: 'b2',
        from: '2027-01-01',
        to: '2027-01-31',
        label: '#1 · preferred',
        shortLabel: '#1',
        tone: 'primary',
        icon: star,
      },
      { id: 'b3', from: '2027-02-01', to: null, label: '#2', tone: 'primary-muted' },
    ],
  },
  {
    id: 'C',
    name: 'Coastal Imports',
    code: 'coastal-imports',
    segments: [
      { id: 'c1', from: '2026-06-01', to: '2027-02-28', label: '#3', tone: 'primary-soft' },
      {
        id: 'c2',
        from: '2027-03-01',
        to: '2027-04-15',
        label: 'Blocked',
        tone: 'destructive',
        hatched: true,
        icon: ban,
      },
      { id: 'c3', from: '2027-04-16', to: null, label: '#3', tone: 'primary-soft' },
    ],
  },
  {
    id: 'E',
    name: 'Eastern Agro',
    code: 'eastern-agro',
    segments: [{ id: 'e1', from: '2027-06-01', to: null, label: '#4', tone: 'primary-soft' }],
  },
  { id: 'D', name: 'Deccan Mills', code: 'deccan-mills', segments: [] },
];

const legend = [
  { label: '#1 · preferred', tone: 'primary' as const },
  { label: '#2', tone: 'primary-muted' as const },
  { label: '#3 and below', tone: 'primary-soft' as const },
  { label: 'Blocked', tone: 'destructive' as const, hatched: true },
  { label: 'Not set', tone: 'gap' as const },
];

function SourcingRulesStory() {
  const [asOf, setAsOf] = useState<string | null>(null);
  const [clicked, setClicked] = useState('Click a bar or a dashed gap');

  const describe = (row: SupplierRow, what: string, period: TimelinePeriod) =>
    setClicked(`${row.name}: ${what} · ${periodText(period, 'en-GB')}`);

  const columns: ColumnDef<SupplierRow, unknown>[] = [
    getDragHandleColumn<SupplierRow>(),
    {
      accessorKey: 'name',
      header: 'Supplier',
      size: 220,
      cell: ({ row }) => (
        <div className="text-start">
          <div className="font-semibold">{row.original.name}</div>
          <div className="font-mono text-xs text-muted-foreground">{row.original.code}</div>
        </div>
      ),
    },
    timelineColumn<SupplierRow>({
      today: TODAY,
      context: {
        legend,
        legendNote: 'The first allowed supplier is the preferred one. Drag a row to change the order.',
      },
      marker: asOf ? { date: asOf, label: 'As of' } : undefined,
      getSegments: (row) => row.segments,
      getRowLabel: (row) => row.name,
      gapLabel: '+ Not set',
      onSegmentClick: (row, segment) => describe(row, segment.label, segment),
      onGapClick: (row, gap) => describe(row, 'add a rule', gap),
    }),
  ];
  const table = useDataTable({
    columns,
    slug: 'story-timeline',
    label: 'Suppliers',
    query: { data: { result: suppliers, count: suppliers.length } },
    enableRowSelection: false,
    defaultContext: [timelineWindowCondition(TODAY)],
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          As of
          <input
            type="date"
            className="rounded-md border border-input bg-card px-2 py-1"
            onChange={(event) => setAsOf(event.target.value || null)}
          />
        </label>
        <span className="text-muted-foreground">{clicked}</span>
      </div>
      <div className="h-96">
        <DataTable
          table={table}
          mode="fill"
          enableViews={false}
          searchConfig={{ columns: [{ id: 'name', label: 'Supplier' }] }}
          rowReorder={{
            onMove: (move) => setClicked(`Move ${JSON.stringify(move)}`),
            canMove: (row) => row.segments.length > 0,
          }}
        />
      </div>
    </div>
  );
}

export const SourcingRules: StoryObj = {
  render: () => <SourcingRulesStory />,
};

// The axis and a track on their own, outside a table
function StandaloneStory() {
  const window = useTimelineWindow(TODAY, 6);
  return (
    <div className="space-y-2 rounded-xl border bg-card p-4">
      <TimelineWindowControls state={window} />
      <div className="relative h-10 border-b">
        <TimelineAxis window={window.window} today={TODAY} />
      </div>
      <TimelineTrack
        window={window.window}
        today={TODAY}
        label="GST rate"
        segments={[
          { id: 'r1', from: null, to: '2027-03-31', label: 'GST 5%', tone: 'neutral' },
          { id: 'r2', from: '2027-04-01', to: null, label: 'GST 12%', tone: 'success' },
        ]}
      />
    </div>
  );
}

export const Standalone: StoryObj = {
  render: () => <StandaloneStory />,
};
