import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { takeDialogLink } from '../utils/dialogLink';
import type { DialogHandle } from './useDialog';

export interface UseDialogLinkOptions<K extends string> {
  // The values the link may carry for the dialog to start with
  keys?: readonly K[];
  // False while the user may not use the dialog; the link then stays unused
  enabled?: boolean;
}

// Opens a dialog when the page is reached through a link made by dialogLink() for its flag, once: its values become the
// prefill of that opening only (empty again once the dialog closes) and the link leaves the URL, so a refresh or Back
// doesn't open it again
export function useDialogLink<K extends string = never>(
  handle: DialogHandle,
  flag: string,
  options: UseDialogLinkOptions<K> = {},
): { prefill: Partial<Record<K, string>> } {
  const { enabled = true } = options;
  const [searchParams, setSearchParams] = useSearchParams();
  const [prefill, setPrefill] = useState<Partial<Record<K, string>>>({});
  const { open, isOpen } = handle;
  const keysKey = (options.keys ?? []).join('|');
  const keys = useMemo(() => (keysKey ? (keysKey.split('|') as K[]) : []), [keysKey]);

  useEffect(() => {
    if (!isOpen) setPrefill({});
  }, [isOpen]);

  useEffect(() => {
    if (!enabled) return;
    const taken = takeDialogLink(searchParams, flag, keys);
    if (!taken) return;
    setPrefill(taken.values);
    open();
    setSearchParams(taken.rest, { replace: true });
  }, [enabled, searchParams, flag, keys, open, setSearchParams]);

  return { prefill };
}
