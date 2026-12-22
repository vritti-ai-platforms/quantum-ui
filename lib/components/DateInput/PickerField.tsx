import type React from 'react';
import { forwardRef } from 'react';
import { Input } from '../../../shadcn/shadcnInput';
import { cn } from '../../../shadcn/utils';
import { withDisabledTip } from '../../utils/disabledTip';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import { lockedTip, type PermissionGateResult, PermissionLockIcon } from '../PermissionGate';

// The buttons at a picker field's end: its clear button, where it has one, and its calendar button
export const PICKER_ACTIONS_CLASS = 'absolute inset-y-0 right-1 flex items-center gap-0.5';

interface PickerFieldProps {
  label?: string;
  required?: boolean;
  inputId: string;
  gate: PermissionGateResult;
  disabled: boolean;
  description?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

// Frames a picker: its label (with a lock where the plan locks it), the control with its disabled tip, then its
// description or error
export const PickerField: React.FC<PickerFieldProps> = ({
  label,
  required,
  inputId,
  gate,
  disabled,
  description,
  error,
  className,
  children,
}) => (
  <Field data-disabled={disabled} className={className}>
    {label && (
      <FieldLabel required={required} htmlFor={inputId} className={cn(gate.locked && 'items-center gap-1.5')}>
        {gate.locked && <PermissionLockIcon reason={gate.reason} className="size-3.5" />}
        {label}
      </FieldLabel>
    )}
    {withDisabledTip(
      <div className="relative">{children}</div>,
      gate.locked ? lockedTip(gate) : undefined,
      disabled,
      'block w-full',
    )}
    {description && !error && <FieldDescription>{description}</FieldDescription>}
    {error && <FieldError>{error}</FieldError>}
  </Field>
);

interface PickerDisplayInputProps {
  id: string;
  name?: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  required?: boolean;
  invalid: boolean;
  onOpen: () => void;
  onBlur?: () => void;
}

// Shows a picker's value read-only, for a picker set to pick from the calendar only; a click or ↓ opens the calendar
export const PickerDisplayInput = forwardRef<HTMLInputElement, PickerDisplayInputProps>(
  ({ id, name, value, placeholder, disabled, required, invalid, onOpen, onBlur }, ref) => (
    <Input
      ref={ref}
      id={id}
      name={name}
      value={value}
      disabled={disabled}
      readOnly
      aria-required={required}
      aria-invalid={invalid}
      placeholder={placeholder}
      className="w-full pr-10"
      onClick={() => {
        if (!disabled) onOpen();
      }}
      onBlur={() => onBlur?.()}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        onOpen();
      }}
    />
  ),
);

PickerDisplayInput.displayName = 'PickerDisplayInput';
