import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { activityFilterConditionsOf, activityJumpCondition, activityJumpOf } from './activityFeedContext';

const feature = { field: 'feature', operator: 'isAnyOf' as const, value: ['uom'] };

describe('activityJumpOf', () => {
  it('reads a saved createdAt-before condition as the jump point', () => {
    const jump = '2026-12-18T18:30:00.000Z';
    assert.equal(activityJumpOf([feature, { field: 'createdAt', operator: 'lt', value: jump }]), jump);
  });

  it('follows the latest when nothing, an older window or a value that is not an instant is saved', () => {
    assert.equal(activityJumpOf([feature]), null);
    assert.equal(
      activityJumpOf([{ field: 'createdAt', operator: 'between', value: ['2026-12-01', '2026-12-07'] }]),
      null,
    );
    assert.equal(activityJumpOf([{ field: 'createdAt', operator: 'lt', value: 'soon' }]), null);
  });
});

describe('activityJumpCondition', () => {
  it('saves a jump point as createdAt before it, and clears it with null', () => {
    assert.deepEqual(activityJumpCondition('2026-12-18T18:30:00.000Z'), {
      field: 'createdAt',
      operator: 'lt',
      value: '2026-12-18T18:30:00.000Z',
    });
    assert.equal(activityJumpCondition(null), null);
  });
});

describe('activityFilterConditionsOf', () => {
  it('keeps the filters and leaves out the jump point', () => {
    const jump = { field: 'createdAt', operator: 'lt' as const, value: '2026-12-18T18:30:00.000Z' };
    assert.deepEqual(activityFilterConditionsOf([feature, jump]), [feature]);
  });
});
