import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { format } from 'date-fns';
import {
  FUTURE_CLOSED_RANGE_PRESETS,
  FUTURE_RANGE_PRESETS,
  PAST_RANGE_PRESETS,
  rangePresetLabel,
  resolveRangePreset,
  rolledCondition,
} from './rangePresets';

// Thursday 11 December 2026
const TODAY = new Date(2026, 11, 11);
const days = (range: { from: Date; to?: Date }) =>
  `${format(range.from, 'yyyy-MM-dd')}..${range.to ? format(range.to, 'yyyy-MM-dd') : ''}`;

describe('resolveRangePreset', () => {
  it('starts the week on the locale’s first day', () => {
    assert.equal(days(resolveRangePreset('thisWeek', TODAY, 0)), '2026-12-06..2026-12-12');
    assert.equal(days(resolveRangePreset('thisWeek', TODAY, 1)), '2026-12-07..2026-12-13');
    assert.equal(days(resolveRangePreset('thisWeek', TODAY, 6)), '2026-12-05..2026-12-11');
    assert.equal(days(resolveRangePreset('lastWeek', TODAY, 1)), '2026-11-30..2026-12-06');
  });

  it('covers whole calendar periods, both ends included', () => {
    assert.equal(days(resolveRangePreset('thisMonth', TODAY, 0)), '2026-12-01..2026-12-31');
    assert.equal(days(resolveRangePreset('lastMonth', TODAY, 0)), '2026-11-01..2026-11-30');
    assert.equal(days(resolveRangePreset('thisQuarter', TODAY, 0)), '2026-10-01..2026-12-31');
    assert.equal(days(resolveRangePreset('lastQuarter', TODAY, 0)), '2026-07-01..2026-09-30');
    assert.equal(days(resolveRangePreset('lastYear', TODAY, 0)), '2025-01-01..2025-12-31');
    assert.equal(days(resolveRangePreset('nextQuarter', TODAY, 0)), '2027-01-01..2027-03-31');
  });

  it('counts the last and next N days with today as one of them', () => {
    assert.equal(days(resolveRangePreset('last7Days', TODAY, 0)), '2026-12-05..2026-12-11');
    assert.equal(days(resolveRangePreset('next30Days', TODAY, 0)), '2026-12-11..2027-01-09');
    assert.equal(days(resolveRangePreset('next12Months', TODAY, 0)), '2026-12-11..2027-12-10');
    assert.equal(days(resolveRangePreset('yearToDate', TODAY, 0)), '2026-01-01..2026-12-11');
  });

  it('leaves From today open-ended', () => {
    assert.equal(days(resolveRangePreset('fromToday', TODAY, 0)), '2026-12-11..');
  });
});

describe('rangePresetLabel', () => {
  it('names the periods in the locale’s language, the rest in English', () => {
    assert.equal(rangePresetLabel('thisWeek', 'en-US'), 'This week');
    assert.equal(rangePresetLabel('lastMonth', 'de-DE'), 'Letzten Monat');
    assert.equal(rangePresetLabel('last30Days', 'de-DE'), 'Last 30 days');
  });
});

describe('rolledCondition', () => {
  it('moves a saved range or day on to what its preset stands for today', () => {
    const lastMonth = {
      field: 'period',
      operator: 'between' as const,
      value: ['2026-10-01', '2026-10-31'],
      preset: 'thisMonth',
    };
    assert.deepEqual(rolledCondition(lastMonth, TODAY, 0).value, ['2026-12-01', '2026-12-31']);
    const asOf = { field: 'asOf', operator: 'equals' as const, value: '2026-12-01', preset: 'today' };
    assert.equal(rolledCondition(asOf, TODAY, 0).value, '2026-12-11');
  });

  it('keeps the same condition when nothing moves or there is no preset', () => {
    const current = { field: 'asOf', operator: 'equals' as const, value: '2026-12-11', preset: 'today' };
    assert.equal(rolledCondition(current, TODAY, 0), current);
    const fixed = { field: 'asOf', operator: 'equals' as const, value: '2026-01-01' };
    assert.equal(rolledCondition(fixed, TODAY, 0), fixed);
  });
});

describe('preset sets', () => {
  it('gives a filter the future ranges that end on a day', () => {
    assert.equal(FUTURE_CLOSED_RANGE_PRESETS.includes('next30Days'), true);
    assert.equal(FUTURE_RANGE_PRESETS.length - FUTURE_CLOSED_RANGE_PRESETS.length, 1);
    assert.equal(PAST_RANGE_PRESETS.includes('last30Days'), true);
  });
});
