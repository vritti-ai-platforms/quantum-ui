import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { actionsThatFit } from './actionsThatFit';

describe('actionsThatFit', () => {
  it('keeps every action when they all fit, with no More button', () => {
    assert.equal(actionsThatFit([100, 100, 100], 80, 316, 8), 3);
  });

  it('moves the actions that do not fit into More, leaving room for the More button', () => {
    // 100 + 8 + 100 + 8 + 80 = 296 fits; a third action would need 404
    assert.equal(actionsThatFit([100, 100, 100], 80, 300, 8), 2);
  });

  it('moves every action into More when not even one fits beside it', () => {
    assert.equal(actionsThatFit([200, 100], 80, 150, 8), 0);
  });

  it('gives an action that renders nothing no room and no More button of its own', () => {
    assert.equal(actionsThatFit([100, 0, 100], 80, 208, 8), 3);
    assert.equal(actionsThatFit([100, 100, 0], 80, 208, 8), 3);
  });
});
