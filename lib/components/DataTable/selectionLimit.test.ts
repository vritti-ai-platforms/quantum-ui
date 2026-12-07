import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_SELECTION_LIMIT, withinSelectionLimit } from './selectionLimit';

describe('withinSelectionLimit', () => {
  it('defaults to the bulk APIs’ 500-item cap', () => {
    assert.equal(DEFAULT_SELECTION_LIMIT, 500);
  });

  it('keeps a change that fits the limit as it is', () => {
    const next = { a: true, b: true };
    assert.equal(withinSelectionLimit({ a: true }, next, 3), next);
  });

  it('keeps every earlier tick and only the new ones that still fit, in page order', () => {
    assert.deepEqual(withinSelectionLimit({ a: true, b: true }, { a: true, b: true, c: true, d: true, e: true }, 3), {
      a: true,
      b: true,
      c: true,
    });
  });

  it('adds nothing once the selection is full, and lets ticks be removed', () => {
    assert.deepEqual(withinSelectionLimit({ a: true, b: true }, { a: true, b: true, c: true }, 2), {
      a: true,
      b: true,
    });
    assert.deepEqual(withinSelectionLimit({ a: true, b: true }, { a: true }, 2), { a: true });
  });
});
