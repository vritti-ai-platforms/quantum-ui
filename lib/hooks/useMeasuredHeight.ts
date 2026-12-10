import { cancelFrame, frame } from 'motion/react';
import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export interface UseMeasuredHeightOptions {
  // Measure only while true; height is undefined otherwise so the caller falls back to its own height. true by default
  enabled?: boolean;
  // Px left between the box's bottom and the window's bottom; 24 by default
  bottomGap?: number;
  // The smallest height returned, so a box low on the page or with content below it stays usable; 320 by default
  minHeight?: number;
}

export interface MeasuredHeight<T extends HTMLElement> {
  // Callback ref for the box being sized
  ref: (node: T | null) => void;
  // Px height that ends the box bottomGap above the window's bottom; undefined until measured or while disabled
  height: number | undefined;
}

// The smallest a measured box gets, when what sits above it leaves little of the window
export const MEASURED_MIN_HEIGHT = 320;

// DOM event a component dispatches (bubbling) when it starts animating its own size, so measured boxes after it in the
// page follow the animation frame by frame; detail is the animation's duration in ms
export const LAYOUT_ANIMATION_EVENT = 'quantum-ui:layout-animation';

// Extra time the per-frame follow keeps running past an announced animation's end, for its last frames to land
const FOLLOW_TAIL_MS = 100;

// Tells measured boxes after `source` in the page that it is animating its size for `durationMs`
export function announceLayoutAnimation(source: Element, durationMs: number): void {
  source.dispatchEvent(new CustomEvent<number>(LAYOUT_ANIMATION_EVENT, { bubbles: true, detail: durationMs }));
}

// How far the element's ancestors and the window are scrolled, so its place in the page reads the same wherever it is
function scrolledAbove(element: HTMLElement): number {
  let scrolled = window.scrollY;
  for (let node = element.parentElement; node; node = node.parentElement) scrolled += node.scrollTop;
  return scrolled;
}

// Measures where a box starts in the page and returns the height that ends it bottomGap above the window's bottom.
// Re-measures when the window resizes or anything above the box resizes (a step bar collapsing, an alert appearing),
// and on every frame while something above it announces a size animation (announceLayoutAnimation)
export function useMeasuredHeight<T extends HTMLElement = HTMLDivElement>({
  enabled = true,
  bottomGap = 24,
  minHeight = MEASURED_MIN_HEIGHT,
}: UseMeasuredHeightOptions = {}): MeasuredHeight<T> {
  // Held in state so the measuring starts again when the box mounts after the first render
  const [element, setElement] = useState<T | null>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    if (!enabled || !element) return;
    let current: number | undefined;
    const compute = () => {
      const start = element.getBoundingClientRect().top + scrolledAbove(element);
      return Math.max(minHeight, Math.floor(window.innerHeight - start - bottomGap));
    };
    const measure = () => {
      current = compute();
      setHeight(current);
    };
    measure();
    // Content above the box is a previous sibling of the box or of one of its ancestors, and growing or shrinking it
    // resizes those ancestors; the box's own height never moves its top, so its re-measures settle at once
    const observer = new ResizeObserver(measure);
    for (let node: Element | null = element; node && node !== document.documentElement; node = node.parentElement) {
      if (node !== element) observer.observe(node);
      for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        observer.observe(sibling);
      }
    }

    // A ResizeObserver reports after layout, and its state update paints a frame late, so the box would trail a size
    // animation above it. While one runs, re-measure on motion's frame loop after it has written that frame's styles
    // and commit the new height before the frame paints
    let followUntil = 0;
    let following = false;
    const follow = () => {
      const next = compute();
      if (next !== current) {
        current = next;
        flushSync(() => setHeight(next));
      }
      if (performance.now() > followUntil) {
        cancelFrame(follow);
        following = false;
      }
    };
    const onLayoutAnimation = (event: Event) => {
      const source = event.target;
      // Only something before the box in the page (above it, or around it) moves its top
      if (!(source instanceof Node) || !(source.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        return;
      }
      const duration = event instanceof CustomEvent && typeof event.detail === 'number' ? event.detail : 0;
      followUntil = Math.max(followUntil, performance.now() + duration + FOLLOW_TAIL_MS);
      if (!following) {
        following = true;
        frame.postRender(follow, true);
      }
    };

    window.addEventListener('resize', measure);
    window.addEventListener(LAYOUT_ANIMATION_EVENT, onLayoutAnimation);
    return () => {
      observer.disconnect();
      cancelFrame(follow);
      window.removeEventListener('resize', measure);
      window.removeEventListener(LAYOUT_ANIMATION_EVENT, onLayoutAnimation);
    };
  }, [element, enabled, bottomGap, minHeight]);

  return { ref: setElement, height: enabled ? height : undefined };
}
