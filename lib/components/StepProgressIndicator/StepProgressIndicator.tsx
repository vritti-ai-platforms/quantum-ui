import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { cn } from '../../../shadcn/utils';
import type { StepProgressMode } from './constants';
import {
  CollapsedSteps,
  ExpandedSteps,
  StepModeToggle,
  StepPeekOverlay,
  type StepProgressStepsProps,
  stepTransition,
  useStepPeek,
} from './StepProgressParts';

export type { StepDef, StepProgressStepsProps } from './StepProgressParts';

export interface StepProgressIndicatorProps extends StepProgressStepsProps {
  // Controlled mode; pair with onModeChange
  mode?: StepProgressMode;
  // Starting mode when uncontrolled; 'expanded' by default
  defaultMode?: StepProgressMode;
  // While collapsed, hovering or keyboard-focusing the bar shows the expanded bar as an overlay without changing mode
  expandOnHover?: boolean;
  // Called when the toggle switches the mode; never called by the hover overlay
  onModeChange?: (mode: StepProgressMode) => void;
}

// Reusable multi-step indicator; with mode, defaultMode or onModeChange it gains a collapsed row and a toggle
export const StepProgressIndicator = ({
  mode: modeProp,
  defaultMode,
  expandOnHover = false,
  onModeChange,
  ...stepsProps
}: StepProgressIndicatorProps) => {
  const [innerMode, setInnerMode] = useState<StepProgressMode>(defaultMode ?? 'expanded');
  const reduceMotion = useReducedMotion();

  const mode = modeProp ?? innerMode;
  const isExpanded = mode === 'expanded';
  const peek = useStepPeek(expandOnHover && !isExpanded);
  const hasToggle = modeProp !== undefined || defaultMode !== undefined || onModeChange !== undefined;

  // Existing usages pass none of the mode props and render exactly the expanded bar as before
  if (!hasToggle) {
    return <ExpandedSteps {...stepsProps} />;
  }

  const transition = stepTransition(reduceMotion);

  // Flips the mode from the toggle and reports it; the hover overlay never comes through here
  const toggleMode = () => {
    const next: StepProgressMode = isExpanded ? 'collapsed' : 'expanded';
    if (modeProp === undefined) setInnerMode(next);
    // The pointer rests on the toggle inside the bar, so a fresh collapse must not open the overlay at once
    peek.close(next === 'collapsed');
    onModeChange?.(next);
  };

  return (
    <div className="relative w-full" {...peek.handlers}>
      <AnimatePresence initial={false}>
        <motion.div
          key={mode}
          className="pr-9"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={transition}
        >
          {isExpanded ? <ExpandedSteps {...stepsProps} /> : <CollapsedSteps {...stepsProps} />}
        </motion.div>
      </AnimatePresence>

      {/* Hover / focus overlay: the expanded bar floats over the content below without taking layout height */}
      <StepPeekOverlay
        open={peek.open}
        steps={stepsProps}
        transition={transition}
        reduceMotion={reduceMotion}
        reserveToggle
      />

      <div className={cn('absolute right-0 z-40', isExpanded || peek.open ? 'top-0.5' : 'top-1')}>
        <StepModeToggle isExpanded={isExpanded} onToggle={toggleMode} />
      </div>
    </div>
  );
};
