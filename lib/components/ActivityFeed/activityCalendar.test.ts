import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  activityDayTotals,
  activityLevelOf,
  activityPeriodEnd,
  activityPeriodOf,
  activityStripCells,
  activityYearCells,
} from './activityCalendar';

const IST = 'Asia/Kolkata';

describe('activity periods', () => {
  it('reads the hour and day on the time zone’s clock', () => {
    assert.equal(activityPeriodOf('2026-12-17T19:10:00Z', 'day', IST), '2026-12-18');
    assert.equal(activityPeriodOf('2026-12-17T19:10:00Z', 'hour', IST), '2026-12-18T00');
    assert.equal(activityPeriodOf('2026-12-17T19:10:00Z', 'day', 'UTC'), '2026-12-17');
  });

  it('jumps to the end of the period, so the period itself is loaded', () => {
    assert.equal(activityPeriodEnd('2026-12-18', IST), '2026-12-18T18:30:00.000Z');
    assert.equal(activityPeriodEnd('2026-12-18T14', IST), '2026-12-18T09:30:00.000Z');
    assert.equal(activityPeriodEnd('2026-12-31', 'UTC'), '2027-01-01T00:00:00.000Z');
  });
});

describe('activityLevelOf', () => {
  it('shades four steps up to the busiest cell, none for an empty one', () => {
    assert.deepEqual(
      [0, 1, 2, 3, 4, 8].map((count) => activityLevelOf(count, 8)),
      [0, 1, 1, 2, 2, 4],
    );
    assert.equal(activityLevelOf(1, 1), 4);
  });
});

describe('activityStripCells', () => {
  it('draws every hour of the days from the first activity to the last', () => {
    const cells = activityStripCells(
      {
        view: 'HOURS',
        first: '2026-12-17T04:00:00Z',
        last: '2026-12-18T10:00:00Z',
        slots: [
          { period: '2026-12-17T09', count: 2 },
          { period: '2026-12-18T15', count: 4 },
        ],
      },
      IST,
    );
    assert.equal(cells.length, 48);
    assert.equal(cells[0].period, '2026-12-17T00');
    assert.equal(cells[47].period, '2026-12-18T23');
    assert.equal(cells[9].count, 2);
    assert.equal(cells[39].level, 4);
    assert.equal(cells[0].level, 0);
  });

  it('draws every day from the first activity to the last', () => {
    const cells = activityStripCells(
      {
        view: 'DAYS',
        first: '2026-11-20T05:00:00Z',
        last: '2026-12-18T05:00:00Z',
        slots: [{ period: '2026-12-01', count: 3 }],
      },
      IST,
    );
    assert.equal(cells.length, 29);
    assert.equal(cells[0].period, '2026-11-20');
    assert.equal(cells.find((cell) => cell.period === '2026-12-01')?.count, 3);
  });
});

describe('activityYearCells', () => {
  it('places each day of the year in its week and weekday, marking days outside the history', () => {
    const cells = activityYearCells(
      {
        view: 'YEAR',
        first: '2026-03-10T05:00:00Z',
        last: '2026-12-18T05:00:00Z',
        year: 2026,
        slots: [{ period: '2026-06-10', count: 5 }],
      },
      IST,
    );
    assert.equal(cells.length, 365);
    // 1 Jan 2026 is a Thursday: week 0, row 4
    assert.deepEqual([cells[0].week, cells[0].weekday], [0, 4]);
    assert.deepEqual([cells[3].period, cells[3].week, cells[3].weekday], ['2026-01-04', 1, 0]);
    assert.equal(cells[0].outside, true);
    assert.equal(cells.find((cell) => cell.period === '2026-03-10')?.outside, false);
    assert.equal(cells.find((cell) => cell.period === '2026-12-19')?.outside, true);
    assert.equal(cells.find((cell) => cell.period === '2026-06-10')?.level, 4);
  });
});

describe('activityDayTotals', () => {
  it('adds up an hour strip by day', () => {
    const totals = activityDayTotals({
      view: 'HOURS',
      first: '2026-12-17T04:00:00Z',
      last: '2026-12-18T10:00:00Z',
      slots: [
        { period: '2026-12-17T09', count: 2 },
        { period: '2026-12-17T10', count: 1 },
        { period: '2026-12-18T15', count: 4 },
      ],
    });
    assert.deepEqual(
      [...totals],
      [
        ['2026-12-17', 3],
        ['2026-12-18', 4],
      ],
    );
  });
});
