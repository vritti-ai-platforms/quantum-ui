import { useEffect } from 'react';

// What dialogs and drawers share as layers over the page: one's closing never leaves the page unclickable, and Escape goes
// to an open confirm first

const OPEN_DIALOG_SELECTOR = '[data-state="open"][role="dialog"], [data-state="open"][role="alertdialog"]';

function ensurePointerEventsWatchdog() {
  const g = globalThis as { __quantumUiPointerWatchdog?: boolean };
  if (g.__quantumUiPointerWatchdog || typeof document === 'undefined') return;
  g.__quantumUiPointerWatchdog = true;
  const fix = () => {
    if (document.body.style.pointerEvents === 'none' && !document.querySelector(OPEN_DIALOG_SELECTOR)) {
      document.body.style.pointerEvents = '';
    }
  };
  new MutationObserver(fix).observe(document.body, { attributes: true, attributeFilter: ['style'] });
}

// Whether no dialog or drawer is open over this one, so a click outside it is meant for it
export function isTopmostDialog(el: HTMLElement | null) {
  if (!el || typeof document === 'undefined') return true;
  const open = document.querySelectorAll(OPEN_DIALOG_SELECTOR);
  return open.length === 0 || open[open.length - 1] === el;
}

function ensureEscapeManager() {
  const g = globalThis as { __quantumUiEscapeMgr?: boolean };
  if (g.__quantumUiEscapeMgr || typeof document === 'undefined') return;
  g.__quantumUiEscapeMgr = true;
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      const confirmStore = (
        globalThis as { __quantumUiConfirmStore?: { getSnapshot: () => { open: boolean }; cancel: () => void } }
      ).__quantumUiConfirmStore;
      if (!confirmStore?.getSnapshot().open) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      confirmStore.cancel();
    },
    true,
  );
}

// Sets up the handling above once, whichever dialog or drawer mounts first
export function useDialogLayer(): void {
  useEffect(() => {
    ensurePointerEventsWatchdog();
    ensureEscapeManager();
  }, []);
}
