import { useEffect, useRef } from 'react';

// Drops a value outside a picker's bounds once, as it arrives, so the field reports it — as a DatePicker reports a date
// outside its min and max as cleared. valueKey names the value, so the same out-of-bounds value is dropped only once
export function useDropOutsideBounds(valueKey: string, outside: boolean, drop: () => void) {
  const dropRef = useRef(drop);
  dropRef.current = drop;
  const droppedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!outside) {
      droppedKey.current = null;
      return;
    }
    if (droppedKey.current === valueKey) return;
    droppedKey.current = valueKey;
    dropRef.current();
  }, [valueKey, outside]);
}
