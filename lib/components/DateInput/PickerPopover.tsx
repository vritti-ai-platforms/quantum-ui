import { CalendarIcon } from 'lucide-react';
import type React from 'react';
import { forwardRef } from 'react';
import { Button } from '../../../shadcn/shadcnButton';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';

// Where a picker's popover opens from: a field's calendar button (lined up with the field's end) or a toolbar chip
// (lined up with its start)
export type PickerOpensFrom = 'field' | 'chip';

interface PickerPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opensFrom: PickerOpensFrom;
  trigger: React.ReactElement;
  contentRef?: React.Ref<HTMLDivElement>;
  // Focuses a control of the popover as it opens; without it focus stays for the calendar's own autoFocus on the
  // selected day, never the previous-month arrow, where a stray Space or Enter would move the month
  onOpenFocus?: () => void;
  children: React.ReactNode;
}

// Opens a picker's calendar from its trigger
export const PickerPopover: React.FC<PickerPopoverProps> = ({
  open,
  onOpenChange,
  opensFrom,
  trigger,
  contentRef,
  onOpenFocus,
  children,
}) => (
  <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger asChild>{trigger}</PopoverTrigger>
    <PopoverContent
      ref={contentRef}
      className="w-auto overflow-hidden p-0"
      align={opensFrom === 'field' ? 'end' : 'start'}
      sideOffset={opensFrom === 'field' ? 10 : undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        onOpenFocus?.();
      }}
    >
      {children}
    </PopoverContent>
  </Popover>
);

interface CalendarButtonProps extends React.ComponentProps<'button'> {
  label: string;
}

// Renders the ghost calendar button at a picker field's end, named for what it picks
export const CalendarButton = forwardRef<HTMLButtonElement, CalendarButtonProps>(({ label, ...buttonProps }, ref) => (
  <Button
    ref={ref}
    type="button"
    variant="ghost"
    size="icon-xs"
    aria-label={label}
    className="text-muted-foreground hover:text-foreground"
    {...buttonProps}
  >
    <CalendarIcon />
    <span className="sr-only">{label}</span>
  </Button>
));

CalendarButton.displayName = 'CalendarButton';
