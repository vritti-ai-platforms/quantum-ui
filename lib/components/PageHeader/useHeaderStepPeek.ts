import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { STEPPER_PEEK_CLOSE_DELAY_MS, STEPPER_PEEK_OPEN_DELAY_MS } from '../StepProgressIndicator/constants';
import { isKeyboardFocus } from '../StepProgressIndicator/StepProgressParts';

// Internal to PageHeader: a collapsed header stepper that expands in place while the pointer rests on its compact row
// or a keyboard user focuses one of its steps. Temporary: it never changes the stepper's mode

interface AreaHandlers {
  onPointerEnter: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: (event: PointerEvent<HTMLDivElement>) => void;
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void;
  onBlur: (event: FocusEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export interface HeaderStepPeek {
  // Whether the collapsed stepper shows expanded right now
  open: boolean;
  // Closes the peek at once and drops any pending open / close, e.g. when the toggle pins a mode
  reset: () => void;
  // Spread on the slot under the title that holds the compact row (collapsed) or the description (expanded)
  slotHandlers: AreaHandlers;
  // Spread on the expanded bar's wrapper
  barHandlers: AreaHandlers;
}

interface UseHeaderStepPeekOptions {
  // Peeking only applies while the stepper is collapsed
  enabled: boolean;
  slotRef: RefObject<HTMLDivElement | null>;
  barRef: RefObject<HTMLDivElement | null>;
}

function buttonsIn(container: Element | null): HTMLButtonElement[] {
  return container ? Array.from(container.querySelectorAll('button')) : [];
}

// Scrolls the horizontal scrollers between `element` and `container` so `element` is in view, without the vertical
// scrolling focus() would do inside a wrapper that is still animating its height
function revealHorizontally(element: HTMLElement, container: HTMLElement) {
  for (let node = element.parentElement; node && node !== container.parentElement; node = node.parentElement) {
    if (node.scrollWidth <= node.clientWidth) continue;
    const box = node.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    if (target.left < box.left) node.scrollLeft -= box.left - target.left + 4;
    else if (target.right > box.right) node.scrollLeft += target.right - box.right + 4;
  }
}

// Hover: the pointer resting on the compact row opens it after STEPPER_PEEK_OPEN_DELAY_MS; leaving the slot and the
// expanded bar closes it after STEPPER_PEEK_CLOSE_DELAY_MS. Touch never opens it. Keyboard: focusing a step in the
// compact row opens it and moves focus to the same step in the expanded bar; Escape or focus leaving closes it
export function useHeaderStepPeek({ enabled, slotRef, barRef }: UseHeaderStepPeekOptions): HeaderStepPeek {
  const [open, setOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Index among the clickable steps to focus once the other form of the stepper has mounted
  const focusInBar = useRef<number | null>(null);
  const focusInRow = useRef<number | null>(null);
  // Set while focus is moved back to the compact row, so that focus does not reopen the peek
  const restoringFocus = useRef(false);

  const clearTimers = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    focusInBar.current = null;
    setOpen(false);
  }, [clearTimers]);

  // Collapsing to the compact form is the only state a peek lives in
  useEffect(() => {
    if (!enabled) reset();
  }, [enabled, reset]);
  useEffect(() => clearTimers, [clearTimers]);

  // Focus follows the step across the swap, since the form it was in is leaving
  useEffect(() => {
    if (open && focusInBar.current !== null && barRef.current) {
      const button = buttonsIn(barRef.current)[focusInBar.current];
      focusInBar.current = null;
      if (button) {
        button.focus({ preventScroll: true });
        revealHorizontally(button, barRef.current);
      }
    }
    if (!open && focusInRow.current !== null) {
      const button = buttonsIn(slotRef.current)[focusInRow.current];
      focusInRow.current = null;
      restoringFocus.current = true;
      button?.focus({ preventScroll: true });
      restoringFocus.current = false;
    }
  }, [open, barRef, slotRef]);

  const isWithin = (node: unknown): boolean =>
    node instanceof Node && (!!slotRef.current?.contains(node) || !!barRef.current?.contains(node));

  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      // The pointer may still be inside after the layout moved under it, and a keyboard user inside keeps it open
      const hovered = !!slotRef.current?.matches(':hover') || !!barRef.current?.matches(':hover');
      const active = document.activeElement;
      if (hovered || (isWithin(active) && active instanceof Element && isKeyboardFocus(active))) return;
      setOpen(false);
    }, STEPPER_PEEK_CLOSE_DELAY_MS);
  };

  const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    clearTimeout(openTimer.current);
    if (open) scheduleClose();
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!open || isWithin(event.relatedTarget)) return;
    reset();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !open) return;
    const active = document.activeElement;
    const index = active instanceof HTMLButtonElement ? buttonsIn(barRef.current).indexOf(active) : -1;
    focusInRow.current = index >= 0 ? index : null;
    reset();
  };

  return {
    open,
    reset,
    slotHandlers: {
      // Only the compact row opens it; once open the slot (now the description) just keeps it open
      onPointerEnter: (event) => {
        if (!enabled || event.pointerType === 'touch') return;
        clearTimeout(closeTimer.current);
        if (open) return;
        clearTimeout(openTimer.current);
        openTimer.current = setTimeout(() => setOpen(true), STEPPER_PEEK_OPEN_DELAY_MS);
      },
      onPointerLeave,
      onFocus: (event) => {
        const target = event.target;
        if (!enabled || open || restoringFocus.current || !(target instanceof HTMLButtonElement)) return;
        const index = buttonsIn(event.currentTarget).indexOf(target);
        if (index < 0 || !isKeyboardFocus(target)) return;
        clearTimers();
        focusInBar.current = index;
        setOpen(true);
      },
      onBlur,
      onKeyDown,
    },
    barHandlers: {
      onPointerEnter: (event) => {
        if (event.pointerType !== 'touch') clearTimeout(closeTimer.current);
      },
      onPointerLeave,
      onBlur,
      onKeyDown,
    },
  };
}
