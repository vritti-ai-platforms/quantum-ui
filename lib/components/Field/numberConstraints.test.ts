import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { boundWords, isOutOfBounds } from './numberConstraints';

describe('boundWords', () => {
  it('reads an inclusive range, a maximum and a minimum', () => {
    assert.equal(boundWords('2', '4'), '2 to 4');
    assert.equal(boundWords(undefined, '4'), 'of 4');
    assert.equal(boundWords('2', undefined), 'min 2');
  });

  it('reads an exclusive minimum as over it', () => {
    assert.equal(boundWords('20', undefined, true), 'over 20');
    assert.equal(boundWords('20', '50', true), 'over 20, of 50');
  });
});

describe('isOutOfBounds', () => {
  it('keeps an inclusive minimum and maximum', () => {
    assert.equal(isOutOfBounds(2, 2, 4), false);
    assert.equal(isOutOfBounds(4, 2, 4), false);
    assert.equal(isOutOfBounds(1, 2, 4), true);
    assert.equal(isOutOfBounds(5, 2, 4), true);
  });

  it('puts the minimum itself out of an exclusive minimum', () => {
    assert.equal(isOutOfBounds(20, 20, undefined, true), true);
    assert.equal(isOutOfBounds(20.001, 20, undefined, true), false);
  });

  it('never marks an empty value', () => {
    assert.equal(isOutOfBounds(undefined, 2, 4), false);
    assert.equal(isOutOfBounds(null, 2, 4, true), false);
  });
});
