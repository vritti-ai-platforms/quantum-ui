import { createContext, useContext, useEffect, useRef } from 'react';

// What a row's actions let the keyboard do on the highlighted row: Enter runs its View action, E its Edit, Delete its
// Delete (always confirmed), "." moves the keyboard onto its action buttons
export interface RowShortcutTarget {
  view?: () => void;
  edit?: () => void;
  remove?: () => void;
  focusActions: () => void;
}

export interface RowShortcutsContextValue {
  rowId: string;
  register: (rowId: string, target: (() => RowShortcutTarget | null) | null) => void;
}

export const RowShortcutsContext = createContext<RowShortcutsContextValue | null>(null);

// Offers a row's actions to the table's row shortcuts; null offers nothing. The target may change every render
export function useRowShortcutTarget(target: RowShortcutTarget | null): void {
  const context = useContext(RowShortcutsContext);
  const targetRef = useRef(target);
  targetRef.current = target;
  const rowId = context?.rowId;
  const register = context?.register;
  useEffect(() => {
    if (!register || rowId === undefined) return;
    register(rowId, () => targetRef.current);
    return () => register(rowId, null);
  }, [register, rowId]);
}
