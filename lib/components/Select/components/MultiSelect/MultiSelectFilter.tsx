import { ChevronDownIcon, Loader2, X } from 'lucide-react';
import type React from 'react';
import { Fragment, forwardRef, useState } from 'react';
import {
  MultiSelectActions,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectGroup,
  MultiSelectGroupLabel,
  MultiSelectList,
  MultiSelectRoot,
  MultiSelectRow,
  MultiSelectSearch,
} from '../../../../../shadcn/shadcnMultiSelect';
import { PopoverTrigger } from '../../../../../shadcn/shadcnPopover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../../../shadcn/shadcnSelect';
import { cn } from '../../../../../shadcn/utils';
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode } from '../../contextAnchor';
import { useMultiSelect } from '../../hooks/useMultiSelect';
import type { AnySelectOption, AsyncSelectState, SelectGroup, SelectValue as SelectValueType } from '../../types';
import type { MultiSelectOptionRenderProps } from './MultiSelect';

export interface MultiSelectFilterOperator {
  value: string;
  label: string;
}

const DEFAULT_MULTI_OPERATORS: MultiSelectFilterOperator[] = [
  { value: 'isAnyOf', label: 'is any of' },
  { value: 'isNotAnyOf', label: 'is not any of' },
];

export interface MultiSelectFilterProps<TOption extends AnySelectOption = AnySelectOption> {
  label?: string;
  placeholder?: string;
  options?: TOption[];
  groups?: SelectGroup[];
  value?: SelectValueType[];
  /** Fires on every tick, on an operator change while something is picked, and on the inline clear, with the operator
   * the selection applies under. */
  onChange?: (values: SelectValueType[], operator: string) => void;
  operator?: string;
  onOperatorChange?: (operator: string) => void;
  operators?: MultiSelectFilterOperator[];
  onBlur?: () => void;
  name: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
  defaultValue?: SelectValueType[];
  /** Caps how many options can be selected; picking past it drops the selected option rendered highest in the list */
  maxSelected?: number;
  /** Whether the selection can be cleared (inline and from the popover footer) — independent of `mode`. Defaults to `true`.
   * A filter that cannot be cleared never empties: unticking its last option leaves it ticked. */
  clearable?: boolean;
  searchPlaceholder?: string;
  asyncState?: AsyncSelectState;
  onOpenChange?: (open: boolean) => void;
  renderOption?: (props: MultiSelectOptionRenderProps<TOption>) => React.ReactNode;
  transformLabel?: (label: string, option: TOption, context: 'option' | 'trigger') => string;
  transformDescription?: (description: string, option: TOption) => string;
  /** `filter` (default) is an applied filter chip; `context` is a DataTable context-bar selector — label and a summary
   * of the selection in a quiet outlined trigger, no operator choice, no inline clear. */
  mode?: FilterMode;
  loading?: boolean;
}

// Compact multi-select filter trigger with count-based label display
export const MultiSelectFilter = forwardRef(
  <TOption extends AnySelectOption = AnySelectOption>(
    {
      label,
      placeholder,
      options,
      groups,
      value: controlledValue,
      onChange,
      operator: controlledOperator,
      onOperatorChange,
      operators = DEFAULT_MULTI_OPERATORS,
      mode = 'filter',
      loading = false,
      onBlur,
      name,
      disabled = false,
      required,
      className,
      id,
      defaultValue,
      maxSelected,
      clearable = true,
      searchPlaceholder = 'Search...',
      asyncState,
      onOpenChange,
      renderOption,
      transformLabel,
      transformDescription,
    }: MultiSelectFilterProps<TOption>,
    ref: React.ForwardedRef<HTMLButtonElement>,
  ) => {
    const [internalOperator, setInternalOperator] = useState(operators[0]?.value ?? 'isAnyOf');
    const activeOperator = controlledOperator ?? internalOperator;
    const [internalValue, setInternalValue] = useState<SelectValueType[]>(defaultValue ?? []);
    const selectedValues = controlledValue ?? internalValue;

    // Applies a selection with its operator — every tick applies at once, like a single select's pick
    function apply(values: SelectValueType[], operator: string) {
      if (controlledValue === undefined) setInternalValue(values);
      onChange?.(values, operator);
    }

    // Switches the operator, applying it at once when something is already picked
    function handleOperatorChange(operator: string) {
      setInternalOperator(operator);
      onOperatorChange?.(operator);
      if (selectedValues.length > 0) apply(selectedValues, operator);
    }

    const state = useMultiSelect({
      options: options ?? [],
      groups,
      value: selectedValues,
      onChange: (values) => apply(values, activeOperator),
      remoteSearch: !!asyncState,
      maxSelected,
      keepOne: !clearable,
    });

    // Resolve search binding -- async delegates to parent, filter always shows search
    const searchValue = asyncState ? asyncState.searchQuery : state.searchQuery;
    const setSearchValue = asyncState ? asyncState.setSearchQuery : state.setSearchQuery;

    function handleOpenChange(open: boolean) {
      state.setOpen(open);
      onOpenChange?.(open);
      if (!open) asyncState?.setSearchQuery('');
    }

    // Renders a single option row
    function renderRow(option: TOption) {
      if (renderOption) {
        return (
          <Fragment key={String(option.value)}>
            {renderOption({
              option,
              selected: state.selectedSet.has(option.value),
              onSelect: () => state.toggleOption(option.value),
              multiple: true,
            })}
          </Fragment>
        );
      }
      const optionLabel = transformLabel ? transformLabel(option.label, option, 'option') : option.label;
      const optionDescription = option.description
        ? transformDescription
          ? transformDescription(option.description, option)
          : option.description
        : undefined;

      return (
        <MultiSelectRow
          key={String(option.value)}
          name={optionLabel}
          description={optionDescription}
          checked={state.selectedSet.has(option.value)}
          onToggle={() => {
            state.toggleOption(option.value);
          }}
          disabled={option.disabled}
        />
      );
    }

    // Renders the option list content (flat or grouped)
    function renderOptions() {
      if (asyncState?.loading) {
        return (
          <div className="flex items-center justify-center gap-2 py-6">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        );
      }

      if (state.filteredOptions.length === 0) {
        return <MultiSelectEmpty />;
      }

      if (!state.grouped) {
        return state.filteredOptions.map(renderRow);
      }

      return (
        <>
          {state.grouped.ungrouped.map(renderRow)}
          {state.grouped.entries.map((entry) => (
            <MultiSelectGroup key={entry.name}>
              <MultiSelectGroupLabel>{entry.name}</MultiSelectGroupLabel>
              {entry.options.map(renderRow)}
            </MultiSelectGroup>
          ))}
        </>
      );
    }

    if (!name) {
      return (
        <span className="inline-flex items-center rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive-ink">
          Select: missing required `name` prop
        </span>
      );
    }

    const hasValues = state.selectedValues.length > 0;
    const isContext = mode === 'context';

    const operatorLabel = operators.find((o) => o.value === activeOperator)?.label ?? activeOperator;
    const triggerText = hasValues
      ? `${label}: ${operatorLabel} ${state.selectedValues.length} selected`
      : (label ?? placeholder);
    // The context trigger's value: the one option's label, a count for more, nothing (so the placeholder shows) for none
    const onlyOption = state.selectedValues.length === 1 ? state.selectedOptions[0] : undefined;
    const contextValue = onlyOption
      ? transformLabel
        ? transformLabel(onlyOption.label, onlyOption, 'trigger')
        : onlyOption.label
      : hasValues
        ? `${state.selectedValues.length} selected`
        : undefined;

    // Clears inline from the chip without opening the popover
    function handleInlineClear(e: React.MouseEvent) {
      e.stopPropagation();
      state.clearAll();
    }

    return (
      <>
        <MultiSelectRoot open={state.open} onOpenChange={handleOpenChange} disabled={disabled}>
          <PopoverTrigger asChild>
            <button
              ref={ref}
              id={id}
              type="button"
              role="combobox"
              aria-expanded={state.open}
              aria-haspopup="listbox"
              aria-controls={state.listboxId}
              aria-required={required}
              disabled={disabled}
              onBlur={onBlur}
              className={cn(
                isContext
                  ? CONTEXT_ANCHOR_CLASS
                  : 'inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm whitespace-nowrap shadow-xs outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                !isContext &&
                  (hasValues
                    ? 'border-primary/40 bg-primary/10 text-primary-ink hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/20'
                    : 'border-input bg-transparent hover:bg-accent hover:text-accent-foreground'),
                className,
              )}
            >
              {isContext ? (
                <ContextAnchorText
                  loading={loading}
                  label={label}
                  value={contextValue}
                  placeholder={placeholder ?? 'All'}
                />
              ) : (
                <span className="truncate">{triggerText}</span>
              )}
              {hasValues && clearable ? (
                <X className="size-3.5 shrink-0 opacity-70 hover:opacity-100" onClick={handleInlineClear} />
              ) : (
                <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
              )}
            </button>
          </PopoverTrigger>

          <MultiSelectContent className="min-w-[250px]">
            {label && (
              <div className="flex items-center gap-1.5 border-b bg-muted/30 px-3 h-[42px] shrink-0">
                <span className="text-sm text-muted-foreground">{label}</span>
                {!isContext && (
                  <Select value={activeOperator} onValueChange={handleOperatorChange}>
                    <SelectTrigger className="h-auto w-auto gap-1 rounded-none border-0 !bg-transparent p-0 shadow-none text-sm font-medium text-foreground hover:!bg-transparent focus-visible:ring-0 data-[state=open]:!bg-transparent">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {operators.map((op) => (
                        <SelectItem key={op.value} value={op.value}>
                          {op.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}
            <MultiSelectSearch
              value={searchValue}
              onValueChange={setSearchValue}
              placeholder={searchPlaceholder}
              searching={asyncState?.searching}
            />

            <MultiSelectList id={state.listboxId} aria-busy={asyncState?.searching || undefined}>
              {renderOptions()}
              {asyncState?.hasMore && <div ref={asyncState.sentinelRef} className="h-1" />}
              {asyncState?.loadingMore && (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="size-3 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Loading more...</span>
                </div>
              )}
            </MultiSelectList>

            {(maxSelected === undefined || clearable) && (
              <MultiSelectActions
                onSelectAll={maxSelected === undefined ? state.selectAll : undefined}
                onClear={clearable ? state.clearAll : undefined}
                disabled={disabled}
              />
            )}
          </MultiSelectContent>
        </MultiSelectRoot>

        {name && state.selectedValues.map((v) => <input key={String(v)} type="hidden" name={name} value={String(v)} />)}
      </>
    );
  },
) as (<TOption extends AnySelectOption = AnySelectOption>(
  props: MultiSelectFilterProps<TOption> & React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null) & { displayName?: string };

MultiSelectFilter.displayName = 'MultiSelectFilter';
