import type React from 'react';
import { forwardRef, useCallback, useRef } from 'react';
import { buttonVariants, Button as ShadcnButton } from '../../../shadcn/shadcnButton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../shadcn/shadcnTooltip';
import { cn } from '../../../shadcn/utils';
import { useTableShortcut } from '../../utils/tableShortcuts';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';
import { Spinner } from '../Spinner';

export interface ButtonProps extends React.ComponentProps<typeof ShadcnButton> {
  isLoading?: boolean;
  loadingText?: string;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  disabledTip?: string;
  permission?: string;
  // in a DataTable (its toolbar, a dialog it opens): a key that presses this button while the table is the one in use
  // — 'n' for its Add action. The table shows the key on the button and lists it on its shortcut sheet under the
  // button's text; outside a DataTable it does nothing
  shortcut?: string;
}

// Button with built-in loading state, adornment support, and optional permission gating
const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      isLoading = false,
      loadingText,
      startAdornment,
      endAdornment,
      disabled,
      disabledTip,
      permission,
      shortcut,
      className,
      asChild,
      ...props
    },
    ref,
  ) => {
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    const ownRef = useRef<HTMLButtonElement | null>(null);
    const setRef = useCallback(
      (node: HTMLButtonElement | null) => {
        ownRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );
    useTableShortcut(
      shortcut
        ? {
            combos: [shortcut],
            label: typeof children === 'string' ? children : (props['aria-label'] ?? 'Action'),
            group: 'Table',
            run: () => ownRef.current?.click(),
            enabled: !locked && !disabled && !isLoading,
            // a button the role doesn't grant isn't there, so neither is its key
            hidden: !granted,
          }
        : null,
    );

    // render = role: the role doesn't grant this action, so the control doesn't exist for this user
    if (!granted) {
      return null;
    }

    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const lockTip = locked ? lockedTip(gate) : undefined;
    const isActuallyDisabled = disabled === true || locked;

    const button = (
      <ShadcnButton
        ref={setRef}
        asChild={asChild}
        aria-keyshortcuts={shortcut}
        disabled={disabled || isLoading || locked}
        aria-busy={isLoading}
        className={cn(isLoading && 'cursor-wait', className)}
        {...props}
      >
        {isLoading ? (
          <>
            <Spinner className="mr-2" />
            {loadingText ?? children}
          </>
        ) : (
          <>
            {locked ? <PermissionLockIcon reason={reason} className="size-3.5" /> : startAdornment}
            {children}
            {endAdornment}
          </>
        )}
      </ShadcnButton>
    );

    const tip = lockTip ?? disabledTip;
    if (!tip || !isActuallyDisabled || asChild) {
      return button;
    }

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            {/* Disabled buttons do not emit hover/focus events, so the tooltip trigger lives on a wrapper. */}
            <span className="inline-flex max-w-full cursor-not-allowed">{button}</span>
          </TooltipTrigger>
          <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  },
);

Button.displayName = 'Button';

export { Button, buttonVariants };
