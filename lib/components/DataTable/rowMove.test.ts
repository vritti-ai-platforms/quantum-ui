import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { moveFromDrop } from './rowMove';
import { MoveTypeValues } from './types';

describe('moveFromDrop', () => {
  const ids = ['1', '3', '5'];

  it('puts a row dropped further down right after the row it landed on', () => {
    assert.deepEqual(moveFromDrop(ids, '1', '3'), { id: '1', anchorId: '3', type: MoveTypeValues.AFTER });
    assert.deepEqual(moveFromDrop(ids, '1', '5'), { id: '1', anchorId: '5', type: MoveTypeValues.AFTER });
  });

  it('puts a row dropped further up right before the row it landed on', () => {
    assert.deepEqual(moveFromDrop(ids, '5', '1'), { id: '5', anchorId: '1', type: MoveTypeValues.BEFORE });
  });

  it('reports nothing for a drop in place or on a row not on screen', () => {
    assert.equal(moveFromDrop(ids, '3', '3'), null);
    assert.equal(moveFromDrop(ids, '3', '9'), null);
  });
});
