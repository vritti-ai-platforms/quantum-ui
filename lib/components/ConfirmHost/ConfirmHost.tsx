import { CircleHelp, TriangleAlert } from 'lucide-react';
import { type ReactNode, useMemo, useSyncExternalStore } from 'react';
import type { DialogHandle } from '../../hooks/useDialog';
import { Alert } from '../Alert';
import { Button } from '../Button';
import { Dialog, DialogActions } from '../Dialog';

export interface ConfirmAlert {
  type: 'default' | 'destructive' | 'warning' | 'success' | 'info';
  text: string;
}

export interface ConfirmOptions {
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive';
  alert?: ConfirmAlert;
  content?: ReactNode;
  // The work the confirm button does (a delete's request): the dialog stays open with the button loading until it
  // settles — closing on success (the confirm resolves true), staying open to retry or cancel on failure
  onConfirm?: () => Promise<unknown>;
}

interface ResolvedConfirmOptions {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: 'default' | 'destructive';
  alert?: ConfirmAlert;
  content?: ReactNode;
  onConfirm?: () => Promise<unknown>;
}

const DEFAULT_CONFIRM_OPTIONS: ResolvedConfirmOptions = {
  title: 'Are you sure?',
  description: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  variant: 'default',
};

export type ConfirmFn = (options?: ConfirmOptions) => Promise<boolean>;

interface ConfirmState {
  open: boolean;
  // the confirm button's work is running: the dialog can't be closed until it settles
  pending: boolean;
  options: ResolvedConfirmOptions;
}

interface ConfirmStore {
  getSnapshot: () => ConfirmState;
  subscribe: (listener: () => void) => () => void;
  confirm: ConfirmFn;
  cancel: () => void;
  accept: () => void;
}

function createConfirmStore(): ConfirmStore {
  let state: ConfirmState = { open: false, pending: false, options: DEFAULT_CONFIRM_OPTIONS };
  let resolver: ((value: boolean) => void) | null = null;
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const settle = (value: boolean) => {
    resolver?.(value);
    resolver = null;
    state = { ...state, open: false, pending: false };
    emit();
  };
  const setPending = (pending: boolean) => {
    state = { ...state, pending };
    emit();
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    confirm: (options) => {
      if (listeners.size === 0) {
        return Promise.resolve(window.confirm(options?.description || options?.title || 'Are you sure?'));
      }
      resolver?.(false);
      return new Promise<boolean>((resolve) => {
        resolver = resolve;
        state = { open: true, pending: false, options: { ...DEFAULT_CONFIRM_OPTIONS, ...options } };
        emit();
      });
    },
    cancel: () => {
      if (!state.pending) settle(false);
    },
    accept: () => {
      const { onConfirm } = state.options;
      if (state.pending) return;
      if (!onConfirm) {
        settle(true);
        return;
      }
      setPending(true);
      onConfirm().then(
        () => settle(true),
        () => setPending(false),
      );
    },
  };
}

export function getConfirmStore(): ConfirmStore {
  const g = globalThis as { __quantumUiConfirmStore?: ConfirmStore };
  if (!g.__quantumUiConfirmStore) g.__quantumUiConfirmStore = createConfirmStore();
  return g.__quantumUiConfirmStore;
}

export const ConfirmHost = () => {
  const store = getConfirmStore();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const { options } = state;

  const handle: DialogHandle = useMemo(
    () => ({
      isOpen: state.open,
      open: () => {},
      close: store.cancel,
      onOpenChange: (val: boolean) => {
        if (!val) store.cancel();
      },
    }),
    [state.open, store],
  );

  return (
    <Dialog
      handle={handle}
      icon={options.variant === 'destructive' ? TriangleAlert : CircleHelp}
      iconVariant={options.variant}
      title={options.title}
      description={options.description}
      content={() => (
        <>
          {options.alert || options.content ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 py-4 text-left">
              {options.alert ? <Alert variant={options.alert.type} description={options.alert.text} /> : null}
              {options.content ? <div>{options.content}</div> : null}
            </div>
          ) : null}
          {/* with nothing between them, the header's divider is the bar's too */}
          <DialogActions className={options.alert || options.content ? undefined : 'border-t-0'}>
            <Button variant="outline" type="button" onClick={store.cancel} disabled={state.pending}>
              {options.cancelLabel}
            </Button>
            <Button variant={options.variant} type="button" onClick={store.accept} isLoading={state.pending}>
              {options.confirmLabel}
            </Button>
          </DialogActions>
        </>
      )}
    />
  );
};
ConfirmHost.displayName = 'ConfirmHost';
