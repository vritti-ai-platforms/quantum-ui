import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchesCombo } from './tableShortcuts';

// A key press as the browser reports it (outside a Mac, so Mod is Ctrl)
function press(key: string, init: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return {
    key,
    code: '',
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...init,
  } as KeyboardEvent;
}

describe('matchesCombo', () => {
  it('matches a letter only without modifiers or Shift', () => {
    assert.equal(matchesCombo(press('f'), 'f'), true);
    assert.equal(matchesCombo(press('F', { shiftKey: true }), 'f'), false);
    assert.equal(matchesCombo(press('f', { ctrlKey: true }), 'f'), false);
  });

  it('matches Shift + letter only when the combo names Shift', () => {
    assert.equal(matchesCombo(press('X', { shiftKey: true }), 'shift+x'), true);
    assert.equal(matchesCombo(press('x'), 'shift+x'), false);
  });

  it('matches a symbol however it is typed', () => {
    assert.equal(matchesCombo(press('?', { shiftKey: true }), '?'), true);
    assert.equal(matchesCombo(press('/'), '/'), true);
    assert.equal(matchesCombo(press(']'), ']'), true);
  });

  it('matches a symbol typed through AltGr, but not with Ctrl alone', () => {
    assert.equal(matchesCombo(press('[', { ctrlKey: true, altKey: true }), '['), true);
    assert.equal(matchesCombo(press('[', { ctrlKey: true }), '['), false);
  });

  it('reads Mod as Ctrl outside a Mac', () => {
    assert.equal(matchesCombo(press('a', { ctrlKey: true }), 'mod+a'), true);
    assert.equal(matchesCombo(press('a', { metaKey: true }), 'mod+a'), false);
    assert.equal(matchesCombo(press('a'), 'mod+a'), false);
  });

  it('matches Alt + digit by the key, whatever character Alt types', () => {
    assert.equal(matchesCombo(press('¡', { altKey: true, code: 'Digit1' }), 'alt+1'), true);
    assert.equal(matchesCombo(press('1', { code: 'Digit1' }), 'alt+1'), false);
  });

  it('names Space, Enter and the arrows', () => {
    assert.equal(matchesCombo(press(' '), 'space'), true);
    assert.equal(matchesCombo(press('Enter'), 'enter'), true);
    assert.equal(matchesCombo(press('ArrowDown'), 'arrowdown'), true);
    assert.equal(matchesCombo(press('ArrowDown', { shiftKey: true }), 'arrowdown'), false);
  });
});
