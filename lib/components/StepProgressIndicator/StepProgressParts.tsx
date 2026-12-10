import { Check, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type FocusEvent, Fragment, type KeyboardEvent, type ReactNode, useState } from 'react';
import { cn } from '../../../shadcn/utils';
import { Button } from '../Button';
import { Progress } from '../Progress';
import { Tooltip } from '../Tooltip';
import { Typography } from '../Typography';

// Internal building blocks shared by StepProgressIndicator and PageHeader's stepper; not part of the public API

export interface StepDef {
  label: string;
  icon: ReactNode;
}

// The step data a bar draws, shared by StepProgressIndicator and PageHeader's `stepper`
export interface StepProgressStepsProps {
  steps: StepDef[];
  // 1-based step the flow is on; past the last step reads as every step done
  currentStep: number;
  // 0–100 progress through the current step, drawn on its progress bar (expanded) or its segment (collapsed)
  progress?: number;
  // Makes steps navigable: called with the 1-based step clicked
  onStepClick?: (step: number) => void;
  // Which steps can be clicked when `onStepClick` is set; every step by default
  isStepClickable?: (step: number) => boolean;
  // The 1-based step being shown, marked apart from the current one; defaults to the current step
  selectedStep?: number;
}

export interface StepTransition {
  duration: number;
  ease: readonly [number, number, number, number];
}

// The fade both the mode switch and the overlay use; instant under reduced motion
export function stepTransition(reduceMotion: boolean | null): StepTransition {
  return { duration: reduceMotion ? 0 : 0.18, ease: [0.4, 0, 0.2, 1] };
}

// Full bar: icon circles, connector lines and per-step progress bars; optionally navigable
export function ExpandedSteps({
  steps,
  currentStep,
  progress = 0,
  onStepClick,
  isStepClickable,
  selectedStep = currentStep,
}: StepProgressStepsProps) {
  return (
    <div className="flex w-full items-start justify-between">
      {steps.map((step, index) => {
        const num = index + 1;
        const isCompleted = num < currentStep;
        const isActive = num === currentStep;
        const isClickable = !!onStepClick && (isStepClickable?.(num) ?? true);
        const isSelected = !!onStepClick && num === selectedStep;
        const content = (
          <>
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all',
                isCompleted || isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-secondary text-muted-foreground',
                isSelected && 'ring-2 ring-primary/40 ring-offset-2 ring-offset-background',
              )}
            >
              {isCompleted ? <Check className="h-4 w-4" /> : step.icon}
            </div>
            <Typography
              variant="body2"
              className={cn(
                'whitespace-nowrap text-[10px] transition-all',
                isCompleted || isActive ? 'font-medium text-foreground' : 'text-muted-foreground',
                isSelected && 'underline underline-offset-4',
              )}
            >
              {step.label}
            </Typography>
            <Progress value={isCompleted ? 100 : isActive ? progress : 0} className="h-1 w-16" />
          </>
        );

        return (
          <Fragment key={step.label}>
            {isClickable ? (
              <button
                type="button"
                onClick={() => onStepClick?.(num)}
                aria-current={isSelected ? 'step' : undefined}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {content}
              </button>
            ) : (
              <div className={cn('flex flex-col items-center gap-1.5', onStepClick && 'cursor-not-allowed opacity-70')}>
                {content}
              </div>
            )}

            {index < steps.length - 1 && (
              <div className="mx-2 mt-4 h-0.5 flex-1">
                <div className={cn('h-full rounded-full transition-all', isCompleted ? 'bg-primary' : 'bg-border')} />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

// The current step's segment with its partial progress filled in from the left
function ProgressSegment({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="relative h-0.5 w-3 overflow-hidden rounded-full bg-border sm:w-5">
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all"
        style={{ width: `${Math.min(100, value)}%` }}
      />
    </span>
  );
}

// Thin single row: compact dots joined by a line, then the current step's label and "Step n of m". Partial progress
// fills the segment after the current dot (a trailing segment on the last step)
export function CollapsedSteps({
  steps,
  currentStep,
  progress = 0,
  onStepClick,
  isStepClickable,
  selectedStep = currentStep,
  dense = false,
}: StepProgressStepsProps & { dense?: boolean }) {
  const total = steps.length;
  // A finished flow passes currentStep past the last step; the row then names the last step
  const shownStep = Math.min(Math.max(currentStep, 1), total);
  const shownLabel = steps[shownStep - 1]?.label ?? '';
  const showsProgress = progress > 0 && currentStep >= 1 && currentStep <= total;

  return (
    // Dense is one line of body text tall, so the row sits where a page header's description does
    <div className={cn('flex w-full min-w-0 items-center gap-3', dense ? 'h-6' : 'h-9')}>
      <div className="flex shrink-0 items-center">
        {steps.map((step, index) => {
          const num = index + 1;
          const isCompleted = num < currentStep;
          const isActive = num === currentStep;
          const isClickable = !!onStepClick && (isStepClickable?.(num) ?? true);
          const isSelected = !!onStepClick && num === selectedStep;
          const segmentProgress = isActive && showsProgress;
          const dot = (
            <span
              aria-hidden="true"
              className={cn(
                'block rounded-full transition-all',
                isActive ? 'size-3' : 'size-2.5',
                isCompleted || isActive ? 'bg-primary' : 'bg-border',
                isSelected && 'ring-2 ring-primary/40 ring-offset-2 ring-offset-background',
              )}
            />
          );

          return (
            <Fragment key={step.label}>
              {isClickable ? (
                <button
                  type="button"
                  title={step.label}
                  aria-label={`${step.label}, step ${num} of ${total}`}
                  aria-current={isSelected ? 'step' : undefined}
                  onClick={() => onStepClick?.(num)}
                  className="flex size-5 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {dot}
                </button>
              ) : (
                <span
                  title={step.label}
                  className={cn(
                    'flex size-5 items-center justify-center',
                    onStepClick && 'cursor-not-allowed opacity-70',
                  )}
                >
                  {dot}
                </span>
              )}

              {index < steps.length - 1 &&
                (segmentProgress ? (
                  <ProgressSegment value={progress} />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-0.5 w-3 rounded-full transition-all sm:w-5',
                      isCompleted ? 'bg-primary' : 'bg-border',
                    )}
                  />
                ))}
              {index === steps.length - 1 && segmentProgress && <ProgressSegment value={progress} />}
            </Fragment>
          );
        })}
      </div>
      <div className="flex min-w-0 items-baseline gap-2">
        <Typography variant="body2" className="truncate font-medium text-foreground">
          {shownLabel}
        </Typography>
        <Typography variant="caption" className="shrink-0 whitespace-nowrap">
          Step {shownStep} of {total}
          {showsProgress && <span className="sr-only">, {Math.min(100, Math.round(progress))}% done</span>}
        </Typography>
      </div>
    </div>
  );
}

// Whether the element got focus from the keyboard rather than a pointer
export function isKeyboardFocus(target: EventTarget): boolean {
  if (!(target instanceof Element)) return false;
  try {
    return target.matches(':focus-visible');
  } catch {
    return false;
  }
}

export interface StepPeekHandlers {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onFocus: (event: FocusEvent<HTMLDivElement>) => void;
  onBlur: (event: FocusEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export interface StepPeek {
  // Whether the expanded overlay shows
  open: boolean;
  // Spread on the element wrapping the collapsed row and its overlay
  handlers: StepPeekHandlers;
  // Closes the overlay; `suppress` keeps it shut until the pointer leaves, for a pointer resting on the bar
  close: (suppress: boolean) => void;
}

// Hover / keyboard-focus "peek" of the expanded bar over a collapsed one; Escape dismisses it. Never changes the mode
export function useStepPeek(enabled: boolean): StepPeek {
  const [peek, setPeek] = useState(false);
  // Set after a toggle collapses the bar so the pointer resting on it does not reopen the overlay at once
  const [suppressed, setSuppressed] = useState(false);
  const open = enabled && peek && !suppressed;

  return {
    open,
    close: (suppress) => {
      setPeek(false);
      setSuppressed(suppress);
    },
    handlers: {
      onMouseEnter: () => {
        if (enabled) setPeek(true);
      },
      onMouseLeave: () => {
        setPeek(false);
        setSuppressed(false);
      },
      // Opens on keyboard focus only, so a pointer click on a control inside does not open it
      onFocus: (event) => {
        if (enabled && isKeyboardFocus(event.target)) setPeek(true);
      },
      // Closes once focus leaves the bar and its overlay
      onBlur: (event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setPeek(false);
        setSuppressed(false);
      },
      onKeyDown: (event) => {
        if (event.key === 'Escape' && open) {
          setPeek(false);
          setSuppressed(true);
        }
      },
    },
  };
}

interface StepPeekOverlayProps {
  open: boolean;
  steps: StepProgressStepsProps;
  transition: StepTransition;
  reduceMotion: boolean | null;
  // Leaves room on the right for a toggle drawn over the overlay
  reserveToggle?: boolean;
  // Scrolls the bar sideways when it cannot fit, instead of overflowing the overlay
  scrollable?: boolean;
  // Extra classes for the floating panel, e.g. to move its anchor
  className?: string;
}

// The expanded bar floating over the content below a collapsed row, without taking layout height
export function StepPeekOverlay({
  open,
  steps,
  transition,
  reduceMotion,
  reserveToggle = false,
  scrollable = false,
  className,
}: StepPeekOverlayProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="peek"
          className={cn(
            'absolute -inset-x-3 -top-2 z-30 rounded-lg border bg-background px-3 pt-2 pb-3 shadow-lg',
            className,
          )}
          initial={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
          transition={transition}
        >
          <div className={cn(reserveToggle && 'pr-9', scrollable && '-m-1 overflow-x-auto p-1')}>
            <ExpandedSteps {...steps} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface StepModeToggleProps {
  isExpanded: boolean;
  onToggle: () => void;
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
  // Rotates and cross-fades the icon between its two states with this timing; without it the icon swaps at once
  iconTransition?: StepTransition;
}

// Icon-only button that switches a step bar between expanded and collapsed
export function StepModeToggle({ isExpanded, onToggle, tooltipSide = 'left', iconTransition }: StepModeToggleProps) {
  const label = isExpanded ? 'Collapse steps' : 'Expand steps';
  const icon = isExpanded ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />;
  return (
    <Tooltip content={label} side={tooltipSide}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        aria-expanded={isExpanded}
        onClick={onToggle}
      >
        {iconTransition ? (
          // Both icons share one grid cell while they swap, so the button never changes size
          <span aria-hidden="true" className="grid size-4 place-items-center">
            <AnimatePresence initial={false}>
              <motion.span
                key={isExpanded ? 'collapse' : 'expand'}
                className="col-start-1 row-start-1 flex"
                initial={{ opacity: 0, rotate: iconTransition.duration ? -90 : 0 }}
                animate={{ opacity: 1, rotate: 0 }}
                exit={{ opacity: 0, rotate: iconTransition.duration ? 90 : 0 }}
                transition={iconTransition}
              >
                {icon}
              </motion.span>
            </AnimatePresence>
          </span>
        ) : (
          icon
        )}
      </Button>
    </Tooltip>
  );
}
