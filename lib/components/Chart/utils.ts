// Whether any row has a value for a drawn series
export function hasSeriesValues(view: { rows: Record<string, unknown>[]; series: { id: string }[] } | null): boolean {
  return !!view && view.rows.some((row) => view.series.some((series) => row[series.id] != null));
}

// How many undrawn series the key names before summing up the rest
const NAMED_UNDRAWN = 5;

// Names the series left out of the chart: "Warangal and Vijayawada", "A, B, C, D, E and 3 more"
export function undrawnNames(labels: string[]): string {
  const named = labels.slice(0, NAMED_UNDRAWN);
  const rest = labels.length - named.length;
  if (rest > 0) return `${named.join(', ')} and ${rest} more`;
  if (named.length === 1) return named[0];
  return `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
}
