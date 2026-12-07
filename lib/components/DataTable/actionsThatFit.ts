// How many actions, in order, stay on the bar: each laid out width plus the gap before it, then a More button for the
// rest when any is left over. A zero width is an action that renders nothing (no permission) and never needs room.
export function actionsThatFit(widths: number[], moreWidth: number, available: number, gap: number): number {
  const rowWidth = (count: number) =>
    widths
      .slice(0, count)
      .filter((width) => width > 0)
      .reduce((total, width, index) => total + width + (index > 0 ? gap : 0), 0);
  const leftOver = (count: number) => widths.slice(count).some((width) => width > 0);

  for (let count = widths.length; count > 0; count -= 1) {
    const row = rowWidth(count);
    const needed = leftOver(count) ? row + (row > 0 ? gap : 0) + moreWidth : row;
    if (needed <= available) return count;
  }
  return 0;
}
