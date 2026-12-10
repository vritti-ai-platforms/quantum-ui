// What sits above a table decides how much of the viewport it gets: a page header (page), plus a tab strip (tab), a
// step indicator (stepper), or both (stepperTab); compact sits beside a panel, under a form or in a dialog. stepper is
// measured (see isMeasuredMode); its entry here is only the height before the first measure
export const DATA_TABLE_MODE_HEIGHTS = {
  page: 'calc(100vh - 280px)',
  tab: 'calc(100vh - 320px)',
  stepper: 'calc(100vh - 355px)',
  stepperTab: 'calc(100vh - 395px)',
  compact: 'calc(100vh - 570px)',
} as const;

// fill has no viewport height: the table takes its parent's full height, for tables inside a sized box like PageContent
export type DataTableMode = keyof typeof DATA_TABLE_MODE_HEIGHTS | 'fill';

// Returns the table box's height for a mode; undefined for fill, which sizes from its parent instead
export function dataTableModeHeight(mode: DataTableMode): string | undefined {
  return mode === 'fill' ? undefined : DATA_TABLE_MODE_HEIGHTS[mode];
}

// Whether a mode hides the pagination while every row fits on one page
export function hidesSinglePagePagination(mode: DataTableMode): boolean {
  return mode === 'compact' || mode === 'fill';
}

// Whether a mode measures where the table box starts and ends it a bottom gap above the window's bottom, whatever sits
// above it (a header step bar in either mode, alerts); the rest use their fixed viewport height
export function isMeasuredMode(mode: DataTableMode): boolean {
  return mode === 'stepper';
}
