import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  dayOffset,
  fitLabel,
  gapsBetween,
  labelStep,
  monthTicks,
  placePeriod,
  shiftWindow,
  timelinePreset,
  timelinePresetMonths,
  windowAround,
  windowFromRange,
  windowRange,
} from './geometry';

// 1 Jan – 31 Dec 2027: 365 days, so a day is 1/365 of the width
const year = { start: '2027-01-01', months: 12 };
const close = (actual: number | undefined, expected: number) =>
  assert.ok(Math.abs((actual ?? Number.NaN) - expected) < 1e-9, `${actual} ≈ ${expected}`);

describe('windowRange', () => {
  it('runs from the first day of the start month for the given months', () => {
    assert.deepEqual(windowRange({ start: '2026-11-15', months: 3 }), { start: '2026-11-01', end: '2027-01-31' });
  });
});

describe('windowFromRange', () => {
  it('reads back the window a range of days was kept as', () => {
    const { start, end } = windowRange({ start: '2026-11-01', months: 12 });
    assert.deepEqual(windowFromRange([start, end]), { start: '2026-11-01', months: 12 });
  });

  it('refuses anything that is not a range of two days in order', () => {
    assert.equal(windowFromRange('2026-11-01'), null);
    assert.equal(windowFromRange(['2027-01-01', '2026-01-01']), null);
  });
});

describe('timeline presets', () => {
  it('names the length of a window kept around today', () => {
    assert.equal(timelinePreset(6), 'timeline-6m');
    assert.equal(timelinePresetMonths('timeline-36m'), 36);
    assert.equal(timelinePresetMonths('today'), null);
  });
});

describe('placePeriod', () => {
  it('places a dated period by its days, both ends included', () => {
    const january = placePeriod({ from: '2027-01-01', to: '2027-01-31' }, year);
    close(january?.offset, 0);
    close(january?.width, (31 / 365) * 100);
    assert.equal(january?.openStart, false);
  });

  it('runs an open period to the window’s edges and says so', () => {
    const always = placePeriod({ from: null, to: null }, year);
    close(always?.offset, 0);
    close(always?.width, 100);
    assert.equal(always?.openStart, true);
    assert.equal(always?.openEnd, true);
  });

  it('clips a period with dates beyond the window, and tells it apart from an open one', () => {
    const long = placePeriod({ from: '2026-06-01', to: '2028-03-31' }, year);
    close(long?.width, 100);
    assert.equal(long?.clippedStart, true);
    assert.equal(long?.openStart, false);
    assert.equal(long?.clippedEnd, true);
  });

  it('leaves out a period entirely outside the window', () => {
    assert.equal(placePeriod({ from: '2026-01-01', to: '2026-12-31' }, year), null);
    assert.equal(placePeriod({ from: '2028-01-01', to: null }, year), null);
  });
});

describe('dayOffset', () => {
  it('measures a day into the window, null outside it', () => {
    close(dayOffset('2027-07-02', year) ?? undefined, (182 / 365) * 100);
    assert.equal(dayOffset('2028-01-01', year), null);
  });
});

describe('monthTicks', () => {
  it('marks every month, naming the year on the first and on each January', () => {
    const ticks = monthTicks({ start: '2026-11-01', months: 4 }, 'en-GB');
    assert.deepEqual(
      ticks.map((tick) => [tick.label, tick.withYear]),
      [
        ['Nov 2026', true],
        ['Dec', false],
        ['Jan 2027', true],
        ['Feb', false],
      ],
    );
  });

  it('marks quarters in a window longer than a year', () => {
    assert.equal(monthTicks({ start: '2027-01-01', months: 36 }, 'en-GB').length, 12);
  });
});

describe('gapsBetween', () => {
  it('finds the days with nothing set, keeping their real bounds', () => {
    const gaps = gapsBetween(
      [
        { from: '2027-03-01', to: '2027-04-15' },
        { from: '2027-06-01', to: null },
      ],
      year,
    );
    assert.deepEqual(gaps, [
      { from: null, to: '2027-02-28' },
      { from: '2027-04-16', to: '2027-05-31' },
    ]);
  });

  it('is the whole timeline when nothing is set, and nothing when a period covers it', () => {
    assert.deepEqual(gapsBetween([], year), [{ from: null, to: null }]);
    assert.deepEqual(gapsBetween([{ from: null, to: null }], year), []);
  });

  it('leaves out gaps outside the window', () => {
    assert.deepEqual(
      gapsBetween(
        [
          { from: '2020-01-01', to: '2026-06-30' },
          { from: '2026-07-01', to: null },
        ],
        year,
      ),
      [],
    );
  });
});

describe('moving the window', () => {
  it('steps a third of its length, and opens a month before today', () => {
    assert.equal(shiftWindow(year, 1).start, '2027-05-01');
    assert.equal(shiftWindow({ start: '2027-01-01', months: 3 }, -1).start, '2026-12-01');
    assert.deepEqual(windowAround('2026-12-12', 12), { start: '2026-11-01', months: 12 });
  });
});

describe('labelStep', () => {
  it('labels every month while a month is wide enough, and skips months as the axis narrows', () => {
    assert.equal(labelStep(1200, 12), 1);
    assert.equal(labelStep(490, 12), 2);
    assert.equal(labelStep(300, 12), 3);
    assert.equal(labelStep(490, 36), 6);
    assert.equal(labelStep(100, 36), 12);
  });

  it('marks the months it was asked to', () => {
    assert.deepEqual(
      monthTicks({ start: '2026-11-01', months: 12 }, 'en-GB', 2).map((tick) => tick.label),
      ['Nov 2026', 'Jan 2027', 'Mar', 'May', 'Jul', 'Sept'],
    );
  });
});

describe('fitLabel', () => {
  const measure = (text: string) => text.length * 7;
  it('takes the longest candidate that fits, then shorter ones, then none', () => {
    assert.equal(fitLabel(['#1 · preferred', '#1'], 200, measure), '#1 · preferred');
    assert.equal(fitLabel(['#1 · preferred', '#1'], 40, measure), '#1');
    assert.equal(fitLabel(['#1 · preferred', '#1'], 10, measure), null);
    assert.equal(fitLabel(['Blocked', null], 30, measure), null);
  });
});
