export type StepProgressMode = 'expanded' | 'collapsed';

// Outer height in px of the bar in each mode, measured in the browser from the rendered classes: expanded is the icon
// circle (h-8) + gap-1.5 + the 10px label (15px line box) + gap-1.5 + the progress bar (h-1); collapsed is the h-9 row
export const STEP_PROGRESS_HEIGHT: Readonly<Record<StepProgressMode, number>> = {
  expanded: 63,
  collapsed: 36,
};

// PageHeader stepper timings, in ms. The collapse / expand size animation matches the sidebar's 200ms width transition
export const STEPPER_ANIMATION_MS = 200;
// How long the pointer rests on a collapsed header's compact steps row before the stepper expands in place
export const STEPPER_PEEK_OPEN_DELAY_MS = 120;
// How long the pointer stays out of an expanded-in-place stepper before it collapses again
export const STEPPER_PEEK_CLOSE_DELAY_MS = 200;
