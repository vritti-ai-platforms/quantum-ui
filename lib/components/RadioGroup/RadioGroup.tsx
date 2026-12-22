import React from 'react';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '../../../shadcn/shadcnField';
import { ShadcnRadioGroup, ShadcnRadioGroupItem } from '../../../shadcn/shadcnRadioGroup';
import { cn } from '../../../shadcn/utils';
import { withDisabledTip } from '../../utils/disabledTip';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

export interface RadioOption {
  value: string;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  options: RadioOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: string;
  orientation?: 'vertical' | 'horizontal';
  variant?: 'classic' | 'card';
  disabled?: boolean;
  className?: string;
  name?: string;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// RadioGroup component with classic and card variants
export const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(
  (
    {
      options,
      value,
      onValueChange,
      defaultValue,
      label,
      required,
      description,
      error,
      orientation = 'vertical',
      variant = 'classic',
      disabled: disabledProp,
      permission,
      className,
      name: _name,
      ...props
    },
    ref,
  ) => {
    const groupId = React.useId();
    const hasError = !!error;
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;

    // render = role: the role doesn't grant this field, so it doesn't exist for this user
    if (!granted) {
      return null;
    }

    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;

    // Render a classic radio item with label and optional description
    const renderClassicItem = (option: RadioOption) => {
      const itemId = `${groupId}-${option.value}`;
      const isItemDisabled = disabled || option.disabled;

      return (
        <Field
          key={option.value}
          orientation="horizontal"
          // Field defaults to `w-full`; override to `w-auto` when horizontal so each option hugs its content
          className={orientation === 'horizontal' ? 'w-auto' : undefined}
          data-disabled={isItemDisabled || undefined}
        >
          <ShadcnRadioGroupItem value={option.value} id={itemId} disabled={isItemDisabled} />
          <FieldContent>
            <FieldLabel htmlFor={itemId} className="font-normal cursor-pointer">
              {option.label}
            </FieldLabel>
            {option.description && <FieldDescription>{option.description}</FieldDescription>}
          </FieldContent>
        </Field>
      );
    };

    // Render a card-style radio item with bordered container
    const renderCardItem = (option: RadioOption) => {
      const itemId = `${groupId}-${option.value}`;
      const isItemDisabled = disabled || option.disabled;

      return (
        <label
          key={option.value}
          htmlFor={itemId}
          className={cn(
            'relative flex cursor-pointer rounded-lg border border-border p-4 transition-colors',
            'hover:bg-muted/50',
            'has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-primary',
            isItemDisabled && 'opacity-50 cursor-not-allowed pointer-events-none',
          )}
        >
          <div className="flex items-start gap-3">
            <ShadcnRadioGroupItem value={option.value} id={itemId} disabled={isItemDisabled} className="mt-0.5" />
            <div>
              <FieldLabel htmlFor={itemId} className="cursor-pointer font-medium">
                {option.label}
              </FieldLabel>
              {option.description && <FieldDescription>{option.description}</FieldDescription>}
            </div>
          </div>
        </label>
      );
    };

    const renderItem = variant === 'card' ? renderCardItem : renderClassicItem;

    const groupClassName = cn(
      variant === 'card'
        ? orientation === 'horizontal'
          ? 'grid grid-cols-2 gap-3'
          : 'flex flex-col gap-3'
        : orientation === 'horizontal'
          ? 'flex flex-row flex-wrap gap-4'
          : 'flex flex-col gap-2',
    );

    return (
      <FieldSet data-invalid={hasError || undefined} className={className}>
        {label && (
          <FieldLegend required={required} variant="label" className={cn(locked && 'flex items-center gap-1.5')}>
            {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
            {label}
          </FieldLegend>
        )}
        {description && !error && <FieldDescription>{description}</FieldDescription>}
        {withDisabledTip(
          <ShadcnRadioGroup
            aria-required={required}
            ref={ref}
            value={value}
            onValueChange={onValueChange}
            defaultValue={defaultValue}
            disabled={disabled}
            orientation={orientation}
            className={groupClassName}
            {...props}
          >
            {options.map(renderItem)}
          </ShadcnRadioGroup>,
          locked ? lockedTip(gate) : undefined,
          disabled,
          'block w-full',
        )}
        {error && <FieldError>{error}</FieldError>}
      </FieldSet>
    );
  },
);

RadioGroup.displayName = 'RadioGroup';
