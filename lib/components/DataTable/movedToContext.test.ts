import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FilterCondition } from '../../types/conditions';
import { movedToContext } from './movedToContext';

const status: FilterCondition = { field: 'status', operator: 'equals', value: 'DRAFT' };
const kind: FilterCondition = { field: 'kind', operator: 'equals', value: 'SHIP' };

describe('movedToContext', () => {
  it('finds a saved filter whose control moved to the context bar', () => {
    assert.deepEqual(movedToContext([status, kind], new Set(['status']), new Set(['kind'])), [status]);
  });

  it('leaves a filter the panel still shows, and one neither place has', () => {
    assert.deepEqual(movedToContext([status], new Set(['status']), new Set(['status'])), []);
    assert.deepEqual(movedToContext([kind], new Set(['status']), new Set()), []);
  });
});
