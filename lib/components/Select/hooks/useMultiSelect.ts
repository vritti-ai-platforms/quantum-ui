import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { AnySelectOption, SelectGroup, SelectValue } from '../types';

interface UseMultiSelectStateProps<TOption extends AnySelectOption> {
  options: TOption[];
  groups?: SelectGroup[];
  value?: SelectValue[];
  onChange?: (values: SelectValue[]) => void;
  onOptionsSelect?: (options: TOption[]) => void;
  defaultValue?: SelectValue[];
  remoteSearch?: boolean;
  // Caps the selection; picking past it drops the oldest selected options
  maxSelected?: number;
  // Keeps the selection from emptying: unticking the last selected option leaves it ticked
  keepOne?: boolean;
}

// Manages controlled/uncontrolled multi-select state, search filtering, and grouping
export function useMultiSelect<TOption extends AnySelectOption>({
  options,
  groups,
  value: controlledValue,
  onChange,
  onOptionsSelect,
  defaultValue,
  remoteSearch,
  maxSelected,
  keepOne,
}: UseMultiSelectStateProps<TOption>) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState<SelectValue[]>(defaultValue ?? []);
  const selectedValues = isControlled ? controlledValue : internalValue;
  const selectedSet = useMemo(() => new Set<SelectValue>(selectedValues), [selectedValues]);

  // Ref to latest selectedValues so callbacks stay reference-stable
  const selectedValuesRef = useRef(selectedValues);
  selectedValuesRef.current = selectedValues;

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const listboxId = useId();

  const optionMap = useMemo(() => {
    const map = new Map<SelectValue, TOption>();
    for (const option of options) {
      map.set(option.value, option);
    }
    return map;
  }, [options]);

  const filteredOptions = useMemo(() => {
    if (remoteSearch || !searchQuery) return options;
    const lower = searchQuery.toLowerCase();
    return options.filter((option) => option.label.toLowerCase().includes(lower));
  }, [options, searchQuery, remoteSearch]);

  const updateSelection = useCallback(
    (nextValues: SelectValue[]) => {
      if (!isControlled) {
        setInternalValue(nextValues);
      }
      onChange?.(nextValues);
    },
    [isControlled, onChange],
  );

  // Toggle a single option on or off
  const toggleOption = useCallback(
    (optionValue: SelectValue) => {
      const option = optionMap.get(optionValue);
      if (option?.disabled) return;
      const current = selectedValuesRef.current;
      if (keepOne && current.length === 1 && current[0] === optionValue) return;
      let nextValues = current.includes(optionValue)
        ? current.filter((v) => v !== optionValue)
        : [...current, optionValue];
      // Past the cap, drop the selected option rendered highest in the list; a pick not rendered (e.g. hidden by an
      // active search) ranks after every rendered one, oldest first. Disabled picks are locked and never dropped.
      if (maxSelected !== undefined && nextValues.length > maxSelected) {
        const renderIndex = new Map(filteredOptions.map((o, index) => [o.value, index]));
        const droppable = nextValues
          .map((v, selectionIndex) => ({ v, rank: renderIndex.get(v) ?? Number.POSITIVE_INFINITY, selectionIndex }))
          .filter(({ v }) => v !== optionValue && !optionMap.get(v)?.disabled)
          .sort((a, b) => a.rank - b.rank || a.selectionIndex - b.selectionIndex);
        const dropped = new Set(droppable.slice(0, nextValues.length - maxSelected).map(({ v }) => v));
        nextValues = nextValues.filter((v) => !dropped.has(v));
      }
      const nextOptions = nextValues.map((v) => optionMap.get(v)).filter(Boolean) as TOption[];
      onOptionsSelect?.(nextOptions);
      updateSelection(nextValues);
    },
    [optionMap, filteredOptions, updateSelection, onOptionsSelect, maxSelected, keepOne],
  );

  // Preserve already-selected disabled options when selecting all
  const selectAll = useCallback(() => {
    const enabledValues = options.filter((o) => !o.disabled).map((o) => o.value);
    const currentDisabledValues = selectedValuesRef.current.filter((v) => optionMap.get(v)?.disabled);
    const nextValues = [...new Set([...currentDisabledValues, ...enabledValues])];
    const nextOptions = nextValues.map((v) => optionMap.get(v)).filter(Boolean) as TOption[];
    onOptionsSelect?.(nextOptions);
    updateSelection(nextValues);
  }, [options, optionMap, updateSelection, onOptionsSelect]);

  // Retain disabled options that are currently selected when clearing
  const clearAll = useCallback(() => {
    const currentDisabledValues = selectedValuesRef.current.filter((v) => optionMap.get(v)?.disabled);
    const remainingOptions = currentDisabledValues.map((v) => optionMap.get(v)).filter(Boolean) as TOption[];
    onOptionsSelect?.(remainingOptions);
    updateSelection(currentDisabledValues);
  }, [optionMap, updateSelection, onOptionsSelect]);

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearchQuery('');
    }
  }, [open]);

  // Map selected values to their option objects for display
  const selectedOptions = useMemo(
    () => selectedValues.map((v) => optionMap.get(v)).filter(Boolean) as TOption[],
    [selectedValues, optionMap],
  );

  // Fire onOptionsSelect once when all initial values resolve from the async option map.
  const notifiedInitialRef = useRef<string | null>(null);
  useEffect(() => {
    if (selectedValues.length === 0) return;
    const allResolved = selectedValues.every((v) => optionMap.has(v));
    if (!allResolved) return;
    const key = [...selectedValues].sort().join(',');
    if (notifiedInitialRef.current === key) return;
    notifiedInitialRef.current = key;
    onOptionsSelect?.(selectedOptions);
  }, [selectedOptions, selectedValues, optionMap, onOptionsSelect]);

  // O(n + g) grouping — one pass over groups, one pass over options
  const grouped = useMemo(() => {
    if (!groups || groups.length === 0) return null;

    const buckets = new Map<string | number, TOption[]>();
    for (const g of groups) {
      buckets.set(g.id, []);
    }

    const ungrouped: TOption[] = [];
    for (const option of filteredOptions) {
      const bucket = option.groupId != null ? buckets.get(option.groupId) : undefined;
      if (bucket) {
        bucket.push(option);
      } else {
        ungrouped.push(option);
      }
    }

    const entries: Array<{ name: string; options: TOption[] }> = [];
    for (const g of groups) {
      const bucket = buckets.get(g.id);
      if (!bucket || bucket.length === 0) continue;
      entries.push({ name: g.name, options: bucket });
    }

    return { ungrouped, entries };
  }, [filteredOptions, groups]);

  return {
    selectedValues,
    selectedSet,
    selectedOptions,
    open,
    setOpen,
    searchQuery,
    setSearchQuery,
    listboxId,
    filteredOptions,
    grouped,
    toggleOption,
    selectAll,
    clearAll,
  };
}
