import type { ColumnDef, Table } from '@tanstack/react-table';
import type { FilterCondition } from '../../types/conditions';
import {
  shiftWindow,
  type TimelinePeriod,
  type TimelineWindow,
  timelinePreset,
  windowAround,
  windowFromRange,
  windowRange,
} from './geometry';
import {
  TimelineAxis,
  type TimelineLegendItem,
  type TimelineMarker,
  type TimelineSegment,
  TimelineTrack,
} from './Timeline';
import { TimelineWindowBar, type TimelineWindowState } from './TimelineWindowControls';

const DEFAULT_FIELD = 'window';
const DEFAULT_MONTHS = 12;

export interface TimelineColumnContext {
  // the context field the table keeps the window in: 'window' by default
  field?: string;
  // the timeline's key, behind a Key button at the end of the controls (shown on hover or focus)
  legend?: TimelineLegendItem[];
  // a line under the key on how to read or change the timeline
  legendNote?: string;
}

interface TimelineColumnBase<TRow> {
  id?: string;
  // names the column in the column settings and export; 'Timeline' by default
  label?: string;
  marker?: TimelineMarker;
  getSegments: (row: TRow) => TimelineSegment[];
  // names the row for screen readers
  getRowLabel: (row: TRow) => string;
  // draws the periods with nothing set as dashed gaps with this label; none when omitted
  gapLabel?: string;
  onSegmentClick?: (row: TRow, segment: TimelineSegment) => void;
  onGapClick?: (row: TRow, gap: TimelinePeriod) => void;
  // the narrowest the column gets, in px; it takes the width the other columns leave
  minWidth?: number;
}

// Either a fixed window, or one the table keeps in its context — saved with its state and its views and read by its
// server, its controls in a group header over the axis
export type TimelineColumnOptions<TRow> = TimelineColumnBase<TRow> &
  (
    | { window: TimelineWindow; today?: string; context?: undefined }
    | { context: TimelineColumnContext; today: string; window?: undefined }
  );

// The window a table's context keeps as the default: the months from the month before today, kept around today so it
// moves on with the days. Add it to useDataTable's defaultContext, so the saved state always holds one
export function timelineWindowCondition(
  today: string,
  months = DEFAULT_MONTHS,
  field = DEFAULT_FIELD,
): FilterCondition {
  const { start, end } = windowRange(windowAround(today, months));
  return { field, operator: 'between', value: [start, end], preset: timelinePreset(months) };
}

// The window the table's context holds, else the default one
function contextWindow<TRow>(table: Table<TRow>, field: string, today: string): TimelineWindow {
  return windowFromRange(table.options.meta?.contextValues(field)) ?? windowAround(today, DEFAULT_MONTHS);
}

// The window's controls, each move kept in the table's context: Today, and a zoom while around today, keep it around
// today (rolling on with the days); earlier / later fix it on its months
function contextControls<TRow>(table: Table<TRow>, field: string, today: string): TimelineWindowState {
  const window = contextWindow(table, field, today);
  const aroundToday = window.start === windowAround(today, window.months).start;
  const keep = (next: TimelineWindow, rolling: boolean) => {
    const { start, end } = windowRange(next);
    table.options.meta?.setContext(field, {
      field,
      operator: 'between',
      value: [start, end],
      ...(rolling ? { preset: timelinePreset(next.months) } : {}),
    });
  };
  return {
    window,
    today,
    setMonths: (months) => (aroundToday ? keep(windowAround(today, months), true) : keep({ ...window, months }, false)),
    earlier: () => keep(shiftWindow(window, -1), false),
    later: () => keep(shiftWindow(window, 1), false),
    goToToday: () => keep(windowAround(today, window.months), true),
  };
}

// A DataTable column drawing each row's periods along a shared month axis: the header is the axis, each cell the row's
// bars and gaps. It fills its cells edge to edge (`meta.flush`) and takes the width the other columns leave. With a
// context it sits under a column group whose header holds the window's controls (`meta.groupControls`), the window
// itself kept in the table's context
export function timelineColumn<TRow>(options: TimelineColumnOptions<TRow>): ColumnDef<TRow, unknown> {
  const { marker, context, today } = options;
  const field = context?.field ?? DEFAULT_FIELD;
  const windowOf = (table: Table<TRow>): TimelineWindow =>
    context ? contextWindow(table, field, options.today) : options.window;
  const id = options.id ?? 'timeline';
  const label = options.label ?? 'Timeline';
  const column: ColumnDef<TRow, unknown> = {
    id,
    header: ({ table }) => <TimelineAxis window={windowOf(table)} today={today} marker={marker} />,
    cell: ({ row, table }) => (
      <TimelineTrack
        window={windowOf(table)}
        today={today}
        marker={marker}
        label={options.getRowLabel(row.original)}
        segments={options.getSegments(row.original)}
        gapLabel={options.gapLabel}
        onSegmentClick={options.onSegmentClick && ((segment) => options.onSegmentClick?.(row.original, segment))}
        onGapClick={options.onGapClick && ((gap) => options.onGapClick?.(row.original, gap))}
      />
    ),
    meta: { grow: true, flush: true, label },
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: options.minWidth ?? 560,
  };
  if (!context) return column;
  return {
    id: `${id}-window`,
    header: ({ table }) => (
      <TimelineWindowBar
        state={contextControls(table, field, options.today)}
        legend={context.legend}
        legendNote={context.legendNote}
      />
    ),
    meta: { grow: true, label, groupControls: true },
    columns: [column],
  };
}
