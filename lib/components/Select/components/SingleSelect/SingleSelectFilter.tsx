import { ChevronDownIcon, Loader2, X } from 'lucide-react';
import type React from 'react';
import { Fragment, forwardRef, useState } from 'react';
import { PopoverTrigger } from '../../../../../shadcn/shadcnPopover';
import {
  Select as RadixSelect,
  SelectContent as RadixSelectContent,
  SelectItem as RadixSelectItem,
  SelectTrigger as RadixSelectTrigger,
  SelectValue as RadixSelectValue,
} from '../../../../../shadcn/shadcnSelect';
import {
  SingleSelectClear,
  SingleSelectContent,
  SingleSelectEmpty,
  SingleSelectGroup,
  SingleSelectGroupLabel,
  SingleSelectList,
  SingleSelectRoot,
  SingleSelectRow,
  SingleSelectSearch,
} from '../../../../../shadcn/shadcnSingleSelect';
import { cn } from '../../../../../shadcn/utils';
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode } from '../../contextAnchor';
import { useSingleSelect } from '../../hooks/useSingleSelect';
import type { AnySelectOption, AsyncSelectState, SelectGroup, SelectValue } from '../../types';
import type { SingleSelectOptionRenderProps } from './SingleSelect';

export interface SelectFilterOperator {
  value: string;
  label: string;
}

const DEFAULT_OPERATORS: SelectFilterOperator[] = [
  { value: 'equals', label: 'equals' },
  { value: 'notEquals', label: 'not equals' },
];

export interface SingleSelectFilterProps<TOption extends AnySelectOption = AnySelectOption> {
  label?: string;
  placeholder?: string;
  options?: TOption[];
  groups?: SelectGroup[];
  value?: SelectValue;
  onChange?: (value: SelectValue) => void;
  operator?: string;
  onOperatorChange?: (operator: string) => void;
  operators?: SelectFilterOperator[];
  onBlur?: () => void;
  name: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
  defaultValue?: SelectValue;
  searchPlaceholder?: string;
  asyncState?: AsyncSelectState;
  onOpenChange?: (open: boolean) => void;
  renderOption?: (props: SingleSelectOptionRenderProps<TOption>) => React.ReactNode;
  transformLabel?: (label: string, option: TOption, context: 'option' | 'trigger') => string;
  transformDescription?: (description: string, option: TOption) => string;
  /** Whether the chosen option can be cleared — independent of `mode`. Defaults to `true`. */
  clearable?: boolean;
  /** `filter` (default) is an applied filter chip; `context` is a DataTable context-bar selector — label and value in a
   * quiet outlined trigger, no operator choice. */
  mode?: FilterMode;
  loading?: boolean;
}

// Compact single-select filter trigger with inline label display
export const SingleSelectFilter = forwardRef(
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
      operators = DEFAULT_OPERATORS,
      clearable = true,
      mode = 'filter',
      loading = false,
      onBlur,
      name,
      disabled = false,
      required,
      className,
      id,
      defaultValue,
      searchPlaceholder = 'Search...',
      asyncState,
      onOpenChange,
      renderOption,
      transformLabel,
      transformDescription,
    }: SingleSelectFilterProps<TOption>,
    ref: React.ForwardedRef<HTMLButtonElement>,
  ) => {
    const [internalOperator, setInternalOperator] = useState(operators[0]?.value ?? 'equals');
    const operator = controlledOperator ?? internalOperator;

    function handleOperatorChange(value: string) {
      setInternalOperator(value);
      onOperatorChange?.(value);
    }

    const state = useSingleSelect({
      options: options ?? [],
      groups,
      value: controlledValue,
      onChange,
      defaultValue,
      remoteSearch: !!asyncState,
    });

    // Resolve search binding -- async delegates to parent, filter always shows search
    const searchValue = asyncState ? asyncState.searchQuery : state.searchQuery;
    const setSearchValue = asyncState ? asyncState.setSearchQuery : state.setSearchQuery;

    function handleOpenChange(open: boolean) {
      state.setOpen(open);
      onOpenChange?.(open);
      if (!open) asyncState?.setSearchQuery('');
    }

    function handleSelectOption(value: SelectValue) {
      state.selectOption(value);
      handleOpenChange(false);
    }

    function handleClearSelection() {
      state.clearSelection();
      handleOpenChange(false);
    }

    // Renders a single option row
    function renderRow(option: TOption) {
      if (renderOption) {
        return (
          <Fragment key={String(option.value)}>
            {renderOption({
              option,
              selected: state.selectedValue === option.value,
              onSelect: () => handleSelectOption(option.value),
              multiple: false,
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
        <SingleSelectRow
          key={String(option.value)}
          name={optionLabel}
          description={optionDescription}
          selected={state.selectedValue === option.value}
          onSelect={() => {
            handleSelectOption(option.value);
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
        return <SingleSelectEmpty />;
      }

      if (!state.grouped) {
        return state.filteredOptions.map(renderRow);
      }

      return (
        <>
          {state.grouped.ungrouped.map(renderRow)}
          {state.grouped.entries.map((entry) => (
            <SingleSelectGroup key={entry.name}>
              <SingleSelectGroupLabel>{entry.name}</SingleSelectGroupLabel>
              {entry.options.map(renderRow)}
            </SingleSelectGroup>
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

    const isContext = mode === 'context';
    const operatorLabel = operators.find((o) => o.value === operator)?.label ?? operator;
    const selectedLabel = state.selectedOption
      ? transformLabel
        ? transformLabel(state.selectedOption.label, state.selectedOption, 'trigger')
        : state.selectedOption.label
      : undefined;
    const triggerText = selectedLabel ? `${label}: ${operatorLabel} ${selectedLabel}` : (label ?? placeholder);

    // Clears inline from the chip without opening the popover
    function handleInlineClear(e: React.MouseEvent) {
      e.stopPropagation();
      handleClearSelection();
    }

    return (
      <>
        <SingleSelectRoot open={state.open} onOpenChange={handleOpenChange} disabled={disabled}>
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
                  (state.selectedOption
                    ? 'border-primary/40 bg-primary/10 text-primary-ink hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/20'
                    : 'border-input bg-transparent hover:bg-accent hover:text-accent-foreground'),
                className,
              )}
            >
              {isContext ? (
                <ContextAnchorText loading={loading} label={label} value={selectedLabel} placeholder={placeholder} />
              ) : (
                <span className="truncate">{triggerText}</span>
              )}
              {state.selectedOption && clearable ? (
                <X className="size-3.5 shrink-0 opacity-70 hover:opacity-100" onClick={handleInlineClear} />
              ) : (
                <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
              )}
            </button>
          </PopoverTrigger>

          <SingleSelectContent className="min-w-[250px]">
            {label && (
              <div className="flex items-center gap-1.5 border-b bg-muted/30 px-3 h-[42px] shrink-0">
                <span className="text-sm text-muted-foreground">{label}</span>
                {!isContext && (
                  <RadixSelect value={operator} onValueChange={handleOperatorChange}>
                    <RadixSelectTrigger className="h-auto w-auto gap-1 rounded-none border-0 !bg-transparent p-0 shadow-none text-sm font-medium text-foreground hover:!bg-transparent focus-visible:ring-0 data-[state=open]:!bg-transparent">
                      <RadixSelectValue />
                    </RadixSelectTrigger>
                    <RadixSelectContent>
                      {operators.map((op) => (
                        <RadixSelectItem key={op.value} value={op.value}>
                          {op.label}
                        </RadixSelectItem>
                      ))}
                    </RadixSelectContent>
                  </RadixSelect>
                )}
              </div>
            )}
            <SingleSelectSearch
              value={searchValue}
              onValueChange={setSearchValue}
              placeholder={searchPlaceholder}
              searching={asyncState?.searching}
            />

            <SingleSelectList id={state.listboxId} aria-busy={asyncState?.searching || undefined}>
              {renderOptions()}
              {asyncState?.hasMore && <div ref={asyncState.sentinelRef} className="h-1" />}
              {asyncState?.loadingMore && (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="size-3 animate-spin text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Loading more...</span>
                </div>
              )}
            </SingleSelectList>

            {clearable && <SingleSelectClear onClear={handleClearSelection} disabled={!state.selectedValue} />}
          </SingleSelectContent>
        </SingleSelectRoot>

        {name && state.selectedValue && <input type="hidden" name={name} value={String(state.selectedValue)} />}
      </>
    );
  },
) as (<TOption extends AnySelectOption = AnySelectOption>(
  props: SingleSelectFilterProps<TOption> & React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null) & { displayName?: string };

SingleSelectFilter.displayName = 'SingleSelectFilter';
