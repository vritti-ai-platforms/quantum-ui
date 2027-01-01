import { FileClock } from 'lucide-react';
import { AnimatePresence, motion, type Target, useReducedMotion } from 'motion/react';
import * as React from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../shadcn/shadcnTooltip';
import { cn } from '../../../shadcn/utils';
import { useDialog } from '../../hooks/useDialog';
import { announceLayoutAnimation } from '../../hooks/useMeasuredHeight';
import { Button } from '../Button';
import { Drawer } from '../Drawer';
import { usePermission } from '../PermissionGate';
import { STEPPER_ANIMATION_MS, type StepProgressMode } from '../StepProgressIndicator/constants';
import {
  CollapsedSteps,
  ExpandedSteps,
  StepModeToggle,
  type StepProgressStepsProps,
  type StepTransition,
} from '../StepProgressIndicator/StepProgressParts';
import { Typography } from '../Typography';
import { useHeaderStepPeek } from './useHeaderStepPeek';

// The header stepper's size animation; instant under reduced motion
function stepperTransition(reduceMotion: boolean | null): StepTransition {
  return { duration: reduceMotion ? 0 : STEPPER_ANIMATION_MS / 1000, ease: [0.4, 0, 0.2, 1] };
}

// What everyone did on the page, shown in a drawer over it
export interface PageHeaderActivity {
  title: string;
  description: string;
  permission?: string;
  content: React.ReactNode;
}

const ACTIVITY_DRAWER_PX = 640;

// The header's way to the page's activity: a quiet icon button (a record with a clock — its change history) leading the
// actions, so the primary action keeps the trailing edge, named by a tooltip. A permission gates it as any button's does:
// absent without the role, disabled with the lock's reason when the plan or site locks it
function ActivityButton({ title, description, permission, content }: PageHeaderActivity) {
  const drawer = useDialog();
  const { locked } = usePermission(permission);
  const button = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Activity"
      permission={permission}
      className="text-muted-foreground hover:text-foreground"
      onClick={drawer.open}
    >
      <FileClock className="size-4.5" />
    </Button>
  );
  if (locked) return button;
  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>Activity</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <Drawer handle={drawer} size={ACTIVITY_DRAWER_PX} icon={FileClock} title={title} description={description}>
        {content}
      </Drawer>
    </>
  );
}

// A part of the header that opens from and closes to zero height, fading and sliding a few px as it goes. Clipped
// while it animates; the parts pad themselves so a focus ring stays inside the clip. A negative bottom margin that
// cancels such padding animates with the height, so a closed part takes no room at all
function revealMotion(transition: StepTransition, reduceMotion: boolean | null, marginBottom = 0) {
  const hidden: Target = { height: 0, marginBottom: 0, opacity: 0, y: reduceMotion ? 0 : -4 };
  const shown: Target = { height: 'auto', marginBottom, opacity: 1, y: 0 };
  return { initial: hidden, animate: shown, exit: hidden, transition, style: { overflow: 'hidden' } } as const;
}

export interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  titleSlot?: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  // Draws an Activity button leading the actions, which opens the page's activity in a drawer
  activity?: PageHeaderActivity;
  // A step bar inside the header: expanded under the header row, or collapsed into a row in place of the description
  stepper?: StepProgressStepsProps;
  // Controlled stepper mode; pair with onStepperModeChange
  stepperMode?: StepProgressMode;
  // Starting stepper mode when uncontrolled; 'expanded' by default
  defaultStepperMode?: StepProgressMode;
  // Called when the header's toggle switches the stepper mode; never called when hovering expands the stepper in place
  onStepperModeChange?: (mode: StepProgressMode) => void;
  // false drops the toggle and keeps the bar expanded (wizards); true by default
  stepperCollapsible?: boolean;
}

export const PageHeader = React.forwardRef<HTMLDivElement, PageHeaderProps>(
  (
    {
      title,
      titleSlot,
      description,
      actions: pageActions,
      activity,
      stepper,
      stepperMode,
      defaultStepperMode = 'expanded',
      onStepperModeChange,
      stepperCollapsible = true,
      className,
      ...props
    },
    ref,
  ) => {
    const { granted: activityGranted } = usePermission(activity?.permission);
    const shownActivity = activityGranted ? activity : undefined;
    const actions =
      pageActions || shownActivity ? (
        <>
          {shownActivity && <ActivityButton {...shownActivity} />}
          {shownActivity && pageActions && <span aria-hidden className="h-5 w-px shrink-0 bg-border" />}
          {pageActions}
        </>
      ) : undefined;
    const [innerMode, setInnerMode] = React.useState<StepProgressMode>(defaultStepperMode);
    const reduceMotion = useReducedMotion();
    const isCollapsed = !!stepper && stepperCollapsible && (stepperMode ?? innerMode) === 'collapsed';
    const slotRef = React.useRef<HTMLDivElement>(null);
    const barRef = React.useRef<HTMLDivElement>(null);
    // A collapsed stepper expands in place while the pointer rests on its compact row or a step there has keyboard focus
    const peek = useHeaderStepPeek({ enabled: isCollapsed, slotRef, barRef });
    // Pinned expanded, or collapsed and peeking
    const showsExpanded = !isCollapsed || peek.open;
    const transition = stepperTransition(reduceMotion);
    const reveal = revealMotion(transition, reduceMotion);
    // The bar's pb-1 keeps a focused step's ring inside the clip; -4px of margin takes that padding back out of layout
    const revealBar = revealMotion(transition, reduceMotion, -4);

    // Content measured below the header (PageContent / DataTable mode="stepper") follows its height frame by frame
    const swapped = React.useRef(showsExpanded);
    React.useLayoutEffect(() => {
      if (swapped.current === showsExpanded) return;
      swapped.current = showsExpanded;
      if (slotRef.current) announceLayoutAnimation(slotRef.current, transition.duration * 1000);
    }, [showsExpanded, transition.duration]);

    // Without a stepper the header renders exactly as it always has
    if (!stepper) {
      return (
        <div
          ref={ref}
          className={cn(
            'flex items-start justify-between gap-4 animate-in fade-in slide-in-from-bottom-1 duration-300',
            className,
          )}
          {...props}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Typography variant="h3">{title}</Typography>
              {titleSlot}
            </div>
            {/* Always render the description line (non-breaking space when empty) so the header height is stable */}
            <Typography variant="body2" intent="muted">
              {description || '\u00A0'}
            </Typography>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2 self-center">{actions}</div>}
        </div>
      );
    }

    // stepperCollapsible={false} keeps the bar expanded with no toggle and nothing to animate, exactly as before
    if (!stepperCollapsible) {
      return (
        <div
          ref={ref}
          className={cn('flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-1 duration-300', className)}
          {...props}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Typography variant="h3">{title}</Typography>
                {titleSlot}
              </div>
              <Typography variant="body2" intent="muted">
                {description || '\u00A0'}
              </Typography>
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2 self-center">{actions}</div>}
          </div>
          {/* Scrolls sideways on its own when the steps cannot fit; the -m-1/p-1 pair keeps the selected step's ring
              from being clipped without changing the layout */}
          <div className="-m-1 overflow-x-auto p-1 animate-in fade-in duration-200">
            <ExpandedSteps {...stepper} />
          </div>
        </div>
      );
    }

    // Only the header's toggle pins the mode; a peek in progress gives way to whatever it pins
    const toggleMode = () => {
      const next: StepProgressMode = isCollapsed ? 'expanded' : 'collapsed';
      if (stepperMode === undefined) setInnerMode(next);
      peek.reset();
      onStepperModeChange?.(next);
    };

    return (
      <div
        ref={ref}
        className={cn('flex flex-col animate-in fade-in slide-in-from-bottom-1 duration-300', className)}
        {...props}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              {/* Collapsed, the description gives way to the compact row; it stays reachable as the title's tooltip */}
              <Typography variant="h3" title={!showsExpanded && description ? description : undefined}>
                {title}
              </Typography>
              {titleSlot}
            </div>
            {/* The slot under the title: the description, or the compact row in its place. Resting the pointer on the
                compact row expands the stepper in place */}
            <div ref={slotRef} {...peek.slotHandlers}>
              <AnimatePresence initial={false}>
                {showsExpanded ? (
                  <motion.div key="description" className="-mx-1" {...reveal}>
                    <Typography variant="body2" intent="muted" className="px-1">
                      {description || '\u00A0'}
                    </Typography>
                  </motion.div>
                ) : (
                  <motion.div key="steps" className="-mx-1" {...reveal}>
                    {/* The label truncates first; only dots too many for the width scroll sideways */}
                    <div className="overflow-x-auto px-1">
                      <CollapsedSteps {...stepper} dense />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-center">
            {actions}
            {/* aria-expanded and the icon follow the pinned mode, not a peek */}
            <StepModeToggle
              isExpanded={!isCollapsed}
              onToggle={toggleMode}
              tooltipSide="bottom"
              iconTransition={transition}
            />
          </div>
        </div>
        <AnimatePresence initial={false}>
          {showsExpanded && (
            // The header row's gap lives inside the bar (pt-6) so it opens and closes with it. The bar scrolls sideways
            // on its own when the steps cannot fit; -mx-1 / px-1 (and pb-1 with the animated -4px margin) keep a step's
            // ring clear of both clips without changing the layout
            <motion.div key="bar" ref={barRef} className="-mx-1" {...revealBar} {...peek.barHandlers}>
              <div className="overflow-x-auto px-1 pt-6 pb-1">
                <ExpandedSteps {...stepper} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  },
);

PageHeader.displayName = 'PageHeader';
