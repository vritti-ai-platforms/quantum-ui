import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { undrawnNames } from './utils';

describe('undrawnNames', () => {
  it('names one series', () => {
    assert.equal(undrawnNames(['Warangal']), 'Warangal');
  });

  it('joins the last two with "and"', () => {
    assert.equal(undrawnNames(['Warangal', 'Vijayawada']), 'Warangal and Vijayawada');
    assert.equal(undrawnNames(['A', 'B', 'C']), 'A, B and C');
  });

  it('names the first five and sums up the rest', () => {
    assert.equal(undrawnNames(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']), 'A, B, C, D, E and 3 more');
  });
});
