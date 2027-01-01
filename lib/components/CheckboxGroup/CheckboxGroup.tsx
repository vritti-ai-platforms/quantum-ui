import { CheckCheck, X } from 'lucide-react';
import React, { useCallback, useMemo } from 'react';
import { Checkbox as ShadcnCheckbox } from '../../../shadcn/shadcnCheckbox';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '../../../shadcn/shadcnField';
import { cn } from '../../../shadcn/utils';
import { withDisabledTip } from '../../utils/disabledTip';
import { Button } from '../Button';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

export interface CheckboxOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface CheckboxGroupProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  options: CheckboxOption[];
  value?: string[];
  onValueChange?: (value: string[]) => void;
  defaultValue?: string[];
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
  orientation?: 'vertical' | 'horizontal';
  columns?: number;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  name?: string;
  onBlur?: () => void;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// CheckboxGroup component for multi-select with Field system integration
export const CheckboxGroup = React.forwardRef<HTMLFieldSetElement, CheckboxGroupProps>(
  (
    {
      options,
      value: controlledValue,
      onValueChange,
      defaultValue,
      label,
      required,
      description,
      error,
      orientation = 'vertical',
      columns,
      disabled: disabledProp,
      permission,
      clearable = false,
      className,
      name: _name,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const groupId = React.useId();
    // The legend is not the fieldset's own first child, so it names the group only when pointed at
    const legendId = `${groupId}-legend`;
    const hasError = !!error;
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;

    // Internal state for uncontrolled mode
    const [internalValue, setInternalValue] = React.useState<string[]>(defaultValue ?? []);
    const isControlled = controlledValue !== undefined;
    const currentValue = isControlled ? controlledValue : internalValue;

    // Commit a new selection array through the shared controlled/uncontrolled path
    const commitValue = useCallback(
      (next: string[]) => {
        if (!isControlled) {
          setInternalValue(next);
        }
        onValueChange?.(next);
      },
      [isControlled, onValueChange],
    );

    // Toggle a value in/out of the selection array
    const handleToggle = useCallback(
      (optionValue: string, checked: boolean) => {
        const next = checked ? [...currentValue, optionValue] : currentValue.filter((v) => v !== optionValue);
        commitValue(next);
      },
      [currentValue, commitValue],
    );

    // Values of every option that can be selected (excludes individually disabled options)
    const selectableValues = useMemo(
      () => options.filter((option) => !option.disabled).map((option) => option.value),
      [options],
    );

    // Header action state: all selectable already chosen / nothing chosen
    const allSelected = selectableValues.length > 0 && selectableValues.every((v) => currentValue.includes(v));
    const noneSelected = currentValue.length === 0;

    // Select every non-disabled option's value
    const handleSelectAll = useCallback(() => {
      commitValue(selectableValues);
    }, [commitValue, selectableValues]);

    // Empty the selection
    const handleClear = useCallback(() => {
      commitValue([]);
    }, [commitValue]);

    // Inline "Select all" / "Clear" actions shown when clearable and the group is not disabled
    const showActions = clearable && !disabled;
    const headerActions = showActions ? (
      <div className="-mr-1 flex items-center gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleSelectAll}
          disabled={allSelected}
          className="h-7 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <CheckCheck className="size-3.5" />
          Select all
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleClear}
          disabled={noneSelected}
          className="h-7 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
          Clear
        </Button>
      </div>
    ) : null;

    // Render a single checkbox option with label and optional description
    const renderItem = (option: CheckboxOption) => {
      const itemId = `${groupId}-${option.value}`;
      const isItemDisabled = disabled || option.disabled;

      return (
        <Field key={option.value} orientation="horizontal" data-disabled={isItemDisabled || undefined}>
          <ShadcnCheckbox
            checked={currentValue.includes(option.value)}
            onCheckedChange={(checked) => handleToggle(option.value, checked === true)}
            disabled={isItemDisabled}
            id={itemId}
            onBlur={onBlur}
          />
          <FieldContent>
            <FieldLabel htmlFor={itemId} className="font-normal cursor-pointer">
              {option.label}
            </FieldLabel>
            {option.description && <FieldDescription>{option.description}</FieldDescription>}
          </FieldContent>
        </Field>
      );
    };

    // Compute layout classes based on columns or orientation
    const groupClassName = cn(
      columns ? `grid gap-3` : orientation === 'horizontal' ? 'flex flex-row flex-wrap gap-4' : 'flex flex-col gap-3',
    );

    // Dynamic grid-cols style when columns prop is provided
    const groupStyle = columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined;

    // render = role: the role doesn't grant this field, so it doesn't exist for this user
    if (!granted) {
      return null;
    }

    return (
      <FieldSet
        ref={ref}
        aria-labelledby={label ? legendId : undefined}
        data-invalid={hasError || undefined}
        className={className}
        {...props}
      >
        {label ? (
          <div className="flex items-center justify-between gap-4">
            <FieldLegend
              id={legendId}
              required={required}
              variant="label"
              className={cn(locked && 'flex items-center gap-1.5')}
            >
              {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
              {label}
            </FieldLegend>
            {headerActions}
          </div>
        ) : (
          headerActions && <div className="flex justify-end">{headerActions}</div>
        )}
        {description && !error && <FieldDescription>{description}</FieldDescription>}
        {withDisabledTip(
          <div className={groupClassName} style={groupStyle}>
            {options.map(renderItem)}
          </div>,
          locked ? lockedTip(gate) : undefined,
          disabled,
          'block w-full',
        )}
        {error && <FieldError>{error}</FieldError>}
      </FieldSet>
    );
  },
);

CheckboxGroup.displayName = 'CheckboxGroup';
