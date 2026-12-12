import type { LucideIcon } from 'lucide-react';
import type React from 'react';
import { useEffect, useRef } from 'react';
import {
  Dialog as ShadcnDialog,
  DialogContent as ShadcnDialogContent,
  DialogDescription as ShadcnDialogDescription,
  DialogHeader as ShadcnDialogHeader,
  DialogTitle as ShadcnDialogTitle,
  DialogTrigger as ShadcnDialogTrigger,
} from '../../../shadcn/shadcnDialog';
import { cn } from '../../../shadcn/utils';
import type { DataDialogHandle } from '../../hooks/useDataDialog';
import type { DialogHandle } from '../../hooks/useDialog';
import { moveFocusAcross } from '../../utils/focusNavigation';

export interface DialogActionsProps {
  children: React.ReactNode;
  className?: string;
}

// Standard dialog/form action bar — a top divider with right-aligned buttons that stack on mobile; once Tab lands on one
// of its buttons, ← / → move between them
export function DialogActions({ children, className }: DialogActionsProps) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrows move between the bar's own buttons
    <div
      className={cn('flex flex-col-reverse gap-2 border-t px-6 pt-4 pb-6 sm:flex-row sm:justify-end', className)}
      onKeyDown={(event) => moveFocusAcross(event, event.currentTarget)}
    >
      {children}
    </div>
  );
}

DialogActions.displayName = 'DialogActions';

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

function isTopmostDialog(el: HTMLElement | null) {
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

interface DialogHeaderProps {
  icon: LucideIcon;
  iconVariant?: 'default' | 'destructive' | 'warning';
  badgeSlot?: React.ReactNode;
  className?: string;
}

export interface DialogProps extends DialogHeaderProps {
  handle: DialogHandle;
  anchor?: (open: () => void) => React.ReactNode;
  content?: (close: () => void) => React.ReactNode;
  trigger?: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  children?: React.ReactNode;
}

// A dialog opened for one thing (useDataDialog): render, the title and the description receive what it was opened with
export interface DataDialogProps<T> extends DialogHeaderProps {
  handle: DataDialogHandle<T>;
  render: (close: () => void, data: T) => React.ReactNode;
  title: React.ReactNode | ((data: T) => React.ReactNode);
  description: React.ReactNode | ((data: T) => React.ReactNode);
}

interface DialogShellProps extends DialogHeaderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opener?: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  children: React.ReactNode;
}

// The frame every dialog shares: its header (icon, title, badge, description) over the content it is given
function DialogShell({
  open,
  onOpenChange,
  opener,
  icon: Icon,
  iconVariant = 'default',
  title,
  description,
  badgeSlot,
  className,
  children,
}: DialogShellProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensurePointerEventsWatchdog();
    ensureEscapeManager();
  }, []);

  return (
    <ShadcnDialog open={open} onOpenChange={onOpenChange}>
      {opener}
      <ShadcnDialogContent
        ref={contentRef}
        className={cn('flex max-h-[95vh] flex-col gap-0 p-0', className)}
        onInteractOutside={(e) => {
          if (!isTopmostDialog(contentRef.current)) e.preventDefault();
        }}
      >
        <ShadcnDialogHeader className="shrink-0 border-b px-6 pt-6 pb-4">
          <ShadcnDialogTitle>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-lg',
                  iconVariant === 'destructive' && 'bg-destructive/10 text-destructive-ink',
                  iconVariant === 'warning' && 'bg-warning/10 text-warning-ink',
                  (!iconVariant || iconVariant === 'default') && 'bg-primary/10 text-primary-ink',
                )}
              >
                <Icon className="size-4" />
              </span>
              <span>{title}</span>
              {badgeSlot}
            </span>
          </ShadcnDialogTitle>
          <ShadcnDialogDescription>{description}</ShadcnDialogDescription>
        </ShadcnDialogHeader>
        {children}
      </ShadcnDialogContent>
    </ShadcnDialog>
  );
}

// A header text, or the one a data dialog builds from what it was opened with
function headerText<T>(text: React.ReactNode | ((data: T) => React.ReactNode), data: T): React.ReactNode {
  return typeof text === 'function' ? text(data) : text;
}

// Composite dialog — controlled by a useDialog() handle, or by a useDataDialog() handle with a render that receives
// what the dialog was opened with
export function Dialog(props: DialogProps): React.JSX.Element;
export function Dialog<T>(props: DataDialogProps<T>): React.JSX.Element;
export function Dialog<T>(props: DialogProps | DataDialogProps<T>): React.JSX.Element {
  if ('render' in props) {
    const { handle, render, title, description, ...header } = props;
    const { payload } = handle;
    return (
      <DialogShell
        {...header}
        open={handle.isOpen && payload !== null}
        onOpenChange={handle.onOpenChange}
        title={payload && headerText(title, payload.data)}
        description={payload && headerText(description, payload.data)}
      >
        {payload && render(handle.close, payload.data)}
      </DialogShell>
    );
  }
  const { handle, anchor, content, trigger, children, ...header } = props;
  return (
    <DialogShell
      {...header}
      open={handle.isOpen}
      onOpenChange={handle.onOpenChange}
      opener={anchor ? anchor(handle.open) : trigger && <ShadcnDialogTrigger asChild>{trigger}</ShadcnDialogTrigger>}
    >
      {content ? (
        content(handle.close)
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">{children}</div>
      )}
    </DialogShell>
  );
}

Dialog.displayName = 'Dialog';
