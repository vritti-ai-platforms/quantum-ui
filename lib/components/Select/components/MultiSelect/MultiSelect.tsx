import { Loader2, X } from 'lucide-react';
import type React from 'react';
import { Fragment, forwardRef, useId } from 'react';
import { Badge } from '../../../../../shadcn/shadcnBadge';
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
  MultiSelectTrigger,
} from '../../../../../shadcn/shadcnMultiSelect';
import { cn } from '../../../../../shadcn/utils';
import { withDisabledTip } from '../../../../utils/disabledTip';
import { Field, FieldDescription, FieldError, FieldLabel } from '../../../Field';
import { lockedTip, PermissionLockIcon, usePermission } from '../../../PermissionGate';
import { useMultiSelect } from '../../hooks/useMultiSelect';
import type { AnySelectOption, AsyncSelectState, SelectGroup, SelectValue } from '../../types';
import type { SingleSelectOptionRenderProps } from '../SingleSelect/SingleSelect';

// The same row contract a single select's renderOption gets; onSelect toggles the option in or out of the selection
export type MultiSelectOptionRenderProps<TOption extends AnySelectOption = AnySelectOption> =
  SingleSelectOptionRenderProps<TOption>;

export interface MultiSelectProps<TOption extends AnySelectOption = AnySelectOption> {
  label?: string;
  description?: React.ReactNode;
  error?: string;
  placeholder?: string;
  options?: TOption[];
  groups?: SelectGroup[];
  value?: SelectValue[];
  onChange?: (values: SelectValue[]) => void;
  onOptionsSelect?: (options: TOption[]) => void;
  onBlur?: () => void;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
  defaultValue?: SelectValue[];
  /** Caps how many options can be selected; picking past it drops the selected option rendered highest in the list */
  maxSelected?: number;
  /** Shows the Clear action in the popover footer; defaults to false. A select that cannot be cleared never empties:
   * unticking its last option leaves it ticked */
  clearable?: boolean;
  maxDisplayedItems?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  asyncState?: AsyncSelectState;
  renderOption?: (props: MultiSelectOptionRenderProps<TOption>) => React.ReactNode;
  transformLabel?: (label: string, option: TOption, context: 'option' | 'trigger') => string;
  transformDescription?: (description: string, option: TOption) => string;
  onOpenChange?: (open: boolean) => void;
  disabledTip?: string;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// Multi-value select with checkbox options, search, and badge chips
export const MultiSelect = forwardRef(
  <TOption extends AnySelectOption = AnySelectOption>(
    {
      label,
      description,
      error,
      placeholder = 'Select options',
      options,
      groups,
      value: controlledValue,
      onChange,
      onOptionsSelect,
      onBlur,
      name,
      disabled: disabledProp = false,
      required,
      className,
      id,
      defaultValue,
      maxSelected,
      clearable = false,
      maxDisplayedItems = 3,
      searchable = false,
      searchPlaceholder = 'Search...',
      asyncState,
      renderOption,
      transformLabel,
      transformDescription,
      onOpenChange,
      disabledTip,
      permission,
    }: MultiSelectProps<TOption>,
    ref: React.ForwardedRef<HTMLButtonElement>,
  ) => {
    const labelId = useId();
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;
    const tip = locked ? lockedTip(gate) : disabledTip;
    const state = useMultiSelect({
      options: options ?? [],
      groups,
      value: controlledValue,
      onChange,
      onOptionsSelect,
      defaultValue,
      remoteSearch: !!asyncState,
      maxSelected,
      keepOne: !clearable,
    });

    // Notifies parent (Select.tsx) of open state changes to gate async queries; clears async search on close
    function handleOpenChange(o: boolean) {
      state.setOpen(o);
      onOpenChange?.(o);
      if (!o) asyncState?.setSearchQuery('');
    }

    // Resolve search binding -- async delegates to parent, static uses local state
    const searchValue = asyncState ? asyncState.searchQuery : state.searchQuery;
    const setSearchValue = asyncState ? asyncState.setSearchQuery : state.setSearchQuery;
    const showSearch = !!asyncState || searchable;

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

    // Renders badge chips, count summary, or placeholder inside the trigger
    function renderTriggerContent() {
      if (state.selectedOptions.length === 0) {
        return <span className="text-muted-foreground">{placeholder}</span>;
      }

      if (state.selectedOptions.length > maxDisplayedItems) {
        return <span className="text-sm">{state.selectedOptions.length} items selected</span>;
      }

      return (
        <span className="flex flex-wrap items-center gap-1">
          {state.selectedOptions.map((option) => (
            <Badge key={String(option.value)} variant="secondary" className="gap-1 pr-1">
              {transformLabel ? transformLabel(option.label, option, 'trigger') : option.label}
              {/* biome-ignore lint/a11y/useSemanticElements: must stay a span — it's nested inside the trigger's
                  <button>, and a nested native <button> is invalid HTML */}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Remove ${option.label}`}
                className="inline-flex cursor-pointer rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  state.toggleOption(option.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    state.toggleOption(option.value);
                  }
                }}
              >
                <X className="size-3 text-muted-foreground hover:text-foreground" />
              </span>
            </Badge>
          ))}
        </span>
      );
    }

    // render = role: the role doesn't grant this field, so it doesn't exist for this user
    if (!granted) {
      return null;
    }

    return (
      <Field data-disabled={disabled}>
        {label && (
          <FieldLabel id={labelId} required={required} className={cn(locked && 'items-center gap-1.5')}>
            {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
            {label}
          </FieldLabel>
        )}

        {withDisabledTip(
          <MultiSelectRoot open={state.open} onOpenChange={handleOpenChange} disabled={disabled}>
            <MultiSelectTrigger
              ref={ref}
              id={id}
              open={state.open}
              listboxId={state.listboxId}
              aria-labelledby={label ? labelId : undefined}
              aria-invalid={!!error}
              aria-required={required}
              disabled={disabled}
              onBlur={onBlur}
              className={className}
            >
              <span className="flex flex-1 flex-wrap items-center gap-1 overflow-hidden">{renderTriggerContent()}</span>
            </MultiSelectTrigger>

            <MultiSelectContent>
              {showSearch && (
                <MultiSelectSearch
                  value={searchValue}
                  onValueChange={setSearchValue}
                  placeholder={searchPlaceholder}
                  searching={asyncState?.searching}
                />
              )}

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
          </MultiSelectRoot>,
          tip,
          disabled,
          'block w-full',
        )}

        {name && state.selectedValues.map((v) => <input key={String(v)} type="hidden" name={name} value={String(v)} />)}

        {description && !error && <FieldDescription>{description}</FieldDescription>}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  },
) as (<TOption extends AnySelectOption = AnySelectOption>(
  props: MultiSelectProps<TOption> & React.RefAttributes<HTMLButtonElement>,
) => React.ReactElement | null) & { displayName?: string };

MultiSelect.displayName = 'MultiSelect';
