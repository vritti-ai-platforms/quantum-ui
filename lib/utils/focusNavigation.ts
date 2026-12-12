import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

// Moving the keyboard around a group of controls with the arrow keys: a menu's items, a row's action buttons, a dialog's
// action bar

// a row being dragged from the keyboard: its arrows, Escape and Enter are the drag's
export const DRAGGING_TARGET = '[aria-pressed="true"][aria-roledescription="sortable"]';

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

// The controls the keyboard can reach inside a container, in page order (hidden ones left out)
export function focusablesIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.getClientRects().length > 0 && !element.closest('[aria-hidden="true"]'),
  );
}

// Focuses the control `step` away from the focused one among a container's, wrapping around; false when the keyboard
// isn't on one of them
function stepFocus(container: HTMLElement, step: number): boolean {
  const items = focusablesIn(container);
  const index = items.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return false;
  items[(index + step + items.length) % items.length]?.focus();
  return true;
}

// Moves the keyboard through a panel's controls with ↑ / ↓ (Home / End for the first / last), as a menu does; leaves
// a key alone while a list's own control is using it (a row being dragged, a field being typed in)
export function moveFocusWithArrows(event: ReactKeyboardEvent<HTMLElement>): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const origin = event.target as HTMLElement;
  if (origin.closest('input, textarea, [contenteditable="true"]') || origin.closest(DRAGGING_TARGET)) return;
  const items = focusablesIn(event.currentTarget);
  if (items.length === 0) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : event.key === 'ArrowDown'
          ? (index + 1) % items.length
          : (index - 1 + items.length) % items.length;
  event.preventDefault();
  items[next]?.focus();
}

// Moves the keyboard along a row of buttons with ← / →, the way the row reads (→ goes left in a right-to-left page),
// once it is on one of them
export function moveFocusAcross(event: KeyboardEvent | ReactKeyboardEvent<HTMLElement>, container: HTMLElement): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const forward = (event.key === 'ArrowRight') === (getComputedStyle(container).direction !== 'rtl');
  if (stepFocus(container, forward ? 1 : -1)) event.preventDefault();
}
