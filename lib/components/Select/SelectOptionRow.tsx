import type React from 'react';
import { MultiSelectRow } from '../../../shadcn/shadcnMultiSelect';
import { SingleSelectRow } from '../../../shadcn/shadcnSingleSelect';
import type { SingleSelectOptionRenderProps } from './components/SingleSelect/SingleSelect';
import type { AnySelectOption } from './types';

export interface SelectOptionRowProps<TOption extends AnySelectOption = AnySelectOption>
  extends SingleSelectOptionRenderProps<TOption> {
  // The row's text, when it differs from the option's label and description
  name?: string;
  description?: string;
  endAdornment?: React.ReactNode;
  className?: string;
}

// The standard option row for a renderOption, given the row props as they come: a checkbox row when the list picks
// several options, a check row otherwise, with the option's label and description unless told otherwise
export function SelectOptionRow<TOption extends AnySelectOption = AnySelectOption>({
  option,
  selected,
  onSelect,
  multiple,
  name = option.label,
  description = option.description,
  endAdornment,
  className,
}: SelectOptionRowProps<TOption>) {
  if (multiple) {
    return (
      <MultiSelectRow
        name={name}
        description={description}
        endAdornment={endAdornment}
        checked={selected}
        onToggle={onSelect}
        disabled={option.disabled}
        className={className}
      />
    );
  }
  return (
    <SingleSelectRow
      name={name}
      description={description}
      endAdornment={endAdornment}
      selected={selected}
      onSelect={onSelect}
      disabled={option.disabled}
      className={className}
    />
  );
}
