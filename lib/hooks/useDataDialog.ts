import { useCallback, useState } from 'react';

// What a data dialog was last opened with; kept after it closes, so its content stays put while it animates out
export interface DialogPayload<T> {
  data: T;
}

export interface DataDialogHandle<T> {
  isOpen: boolean;
  payload: DialogPayload<T> | null;
  // Opens the dialog for one thing — a row, a bar, a gap — that its render receives
  open: (data: T) => void;
  close: () => void;
  onOpenChange: (open: boolean) => void;
}

// Controls a dialog opened for one thing at a time: open(data) shows it with that data, which Dialog's render
// receives, so a page keeps no state of its own for what the dialog is about
export function useDataDialog<T>(): DataDialogHandle<T> {
  const [state, setState] = useState<{ isOpen: boolean; payload: DialogPayload<T> | null }>({
    isOpen: false,
    payload: null,
  });
  const open = useCallback((data: T) => setState({ isOpen: true, payload: { data } }), []);
  const close = useCallback(() => setState((current) => ({ ...current, isOpen: false })), []);
  // only closing goes through here: a data dialog opens through open(data), never by itself
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (!next) close();
    },
    [close],
  );
  return { isOpen: state.isOpen, payload: state.payload, open, close, onOpenChange };
}
