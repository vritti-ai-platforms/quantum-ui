import type { LucideIcon } from 'lucide-react';
import { MoreVertical } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { type ConfirmOptions, useConfirm } from '../../../hooks/useConfirm';
import { useDialog } from '../../../hooks/useDialog';
import { focusablesIn, moveFocusAcross } from '../../../utils/focusNavigation';
import { Button } from '../../Button';
import { Dialog } from '../../Dialog';
import { DropdownMenu } from '../../DropdownMenu';
import { lockedTip, usePermissionGate } from '../../PermissionGate';
import { useRowShortcutTarget } from '../rowShortcuts';

export interface RowAction {
  id: string;
  icon: LucideIcon;
  label: string;
  // a promise (a mutation's mutateAsync) keeps a confirm open with its button loading until the work is done
  onClick?: () => unknown;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  // Tooltip explaining why a disabled direct action is unavailable (not shown inside the ⋮ overflow menu)
  disabledTip?: string;
  hidden?: boolean;
  permission?: string;
  // Asks before onClick runs: true titles it "<label>?" with the action's label and variant on the confirm button, an
  // object overrides any of those; ignored for dialog actions
  confirm?: ConfirmOptions | boolean;
  dialog?: {
    title: string;
    description: string;
    className?: string;
    badgeSlot?: React.ReactNode;
    content: (close: () => void) => React.ReactNode;
  };
}

export interface RowActionsProps {
  actions: RowAction[];
  disabledAll?: boolean;
}

type ResolvedAction = RowAction & { lockTip?: string };

// Renders a single action as a direct icon button or dialog trigger
const DirectAction: React.FC<{ action: ResolvedAction; disabledAll?: boolean }> = ({ action, disabledAll }) => {
  const Icon = action.icon;
  const destructiveClass = action.variant === 'destructive' ? 'text-destructive-ink hover:text-destructive-ink' : '';
  const dialog = useDialog();

  if (action.dialog) {
    return (
      <Dialog
        handle={dialog}
        icon={action.icon}
        iconVariant={action.variant === 'destructive' ? 'destructive' : 'default'}
        title={action.dialog.title}
        description={action.dialog.description}
        badgeSlot={action.dialog.badgeSlot}
        className={action.dialog.className}
        anchor={(open) => (
          <Button
            variant="ghost"
            size="icon"
            className={`size-7 ${destructiveClass}`}
            disabled={disabledAll || action.disabled}
            disabledTip={action.lockTip ?? action.disabledTip}
            onClick={open}
            aria-label={action.label}
            data-action-id={action.id}
          >
            <Icon className="size-4" />
          </Button>
        )}
        content={action.dialog.content}
      />
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className={`size-7 ${destructiveClass}`}
      disabled={disabledAll || action.disabled}
      disabledTip={action.lockTip ?? action.disabledTip}
      onClick={action.onClick}
      aria-label={action.label}
      data-action-id={action.id}
    >
      <Icon className="size-4" />
    </Button>
  );
};

// Runs an action's onClick only once its confirm is accepted, when it asks for one
function withConfirm(action: RowAction, confirm: ReturnType<typeof useConfirm>): RowAction {
  const { onClick } = action;
  if (!action.confirm || action.dialog || !onClick) return action;
  const options: ConfirmOptions = {
    title: `${action.label}?`,
    confirmLabel: action.label,
    variant: action.variant ?? 'default',
    ...(action.confirm === true ? {} : action.confirm),
  };
  return {
    ...action,
    // the confirm runs the action itself, so a promise it returns keeps the dialog loading until it settles
    onClick: () => {
      void confirm({ ...options, onConfirm: async () => onClick() });
    },
  };
}

// Converts actions to DropdownMenu items format
function toDropdownItems(actions: ResolvedAction[], disabledAll?: boolean) {
  return actions.map((action) => {
    if (action.dialog) {
      return {
        type: 'dialog' as const,
        id: action.id,
        label: action.label,
        icon: action.icon,
        variant: action.variant,
        disabled: disabledAll || action.disabled,
        dialog: action.dialog,
      };
    }
    return {
      type: 'item' as const,
      id: action.id,
      label: action.label,
      icon: action.icon,
      variant: action.variant,
      disabled: disabledAll || action.disabled,
      onClick: action.onClick,
    };
  });
}

// Auto-layout row actions: 0→null, 1→button, 2→side-by-side, 3+→primary + ⋮ dropdown
export const RowActions: React.FC<RowActionsProps> = ({ actions, disabledAll }) => {
  const gate = usePermissionGate();
  const confirm = useConfirm();

  // Resolve permissions before the visibility filter so the 1/2/3+ layout counts only what the role grants
  const resolved: ResolvedAction[] = actions.map((action) => {
    const confirmed = withConfirm(action, confirm);
    if (!confirmed.permission) return confirmed;
    const result = gate(confirmed.permission);
    if (!result.granted) return { ...confirmed, hidden: true };
    if (result.locked) return { ...confirmed, disabled: true, lockTip: lockedTip(result) };
    return confirmed;
  });

  const visible = resolved.filter((a) => !a.hidden);
  const containerRef = useRef<HTMLDivElement>(null);
  const view = visible.find((action) => action.id === 'view' && !action.disabled && !disabledAll && !action.dialog);

  // Runs the action with this id from the keyboard as a click would: a button on the row is pressed (its dialog, its
  // confirm), one in the ⋮ menu runs its onClick; none when it's missing, off, or a dialog tucked in the menu.
  // `confirmFirst` asks before an action that has no confirm of its own (a delete from one key)
  function keyboardRun(id: string, confirmFirst = false): (() => void) | undefined {
    const index = visible.findIndex((action) => action.id === id);
    const action = visible[index];
    if (!action || action.disabled || disabledAll) return undefined;
    const onRow = visible.length <= 2 || index === 0;
    if (!onRow && !action.onClick) return undefined;
    const run = () => {
      if (onRow) containerRef.current?.querySelector<HTMLElement>(`[data-action-id="${CSS.escape(id)}"]`)?.click();
      else action.onClick?.();
    };
    if (!confirmFirst || action.confirm || action.dialog) return run;
    return () => {
      void confirm({ title: `${action.label}?`, confirmLabel: action.label, variant: 'destructive' }).then(
        (accepted) => {
          if (accepted) run();
        },
      );
    };
  }

  // ← / → move between the row's buttons once the keyboard is on them
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onKeyDown = (event: KeyboardEvent) => moveFocusAcross(event, container);
    container.addEventListener('keydown', onKeyDown);
    return () => container.removeEventListener('keydown', onKeyDown);
  });

  useRowShortcutTarget(
    visible.length > 0
      ? {
          view: view?.onClick,
          edit: keyboardRun('edit'),
          remove: keyboardRun('delete', true),
          // the keyboard moves onto the row's own buttons (← / → or Tab between them, Enter presses, the ⋮ opens)
          focusActions: () => {
            const container = containerRef.current;
            if (container) focusablesIn(container)[0]?.focus();
          },
        }
      : null,
  );

  if (visible.length === 0) return null;

  if (visible.length === 1) {
    return (
      <div ref={containerRef} className="flex items-center">
        <DirectAction action={visible[0]} disabledAll={disabledAll} />
      </div>
    );
  }

  if (visible.length === 2) {
    return (
      <div ref={containerRef} className="flex items-center gap-1">
        <DirectAction action={visible[0]} disabledAll={disabledAll} />
        <DirectAction action={visible[1]} disabledAll={disabledAll} />
      </div>
    );
  }

  const [primary, ...overflow] = visible;
  return (
    <div ref={containerRef} className="flex items-center gap-1">
      <DirectAction action={primary} disabledAll={disabledAll} />
      <DropdownMenu
        trigger={{
          children: (
            <Button variant="ghost" size="icon" className="size-7" disabled={disabledAll} aria-label="More actions">
              <MoreVertical className="size-4" />
            </Button>
          ),
        }}
        align="end"
        items={toDropdownItems(overflow, disabledAll)}
      />
    </div>
  );
};
