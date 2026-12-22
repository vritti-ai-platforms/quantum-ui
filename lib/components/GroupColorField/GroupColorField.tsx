import { Ban } from 'lucide-react';
import React from 'react';
import { Field, FieldError, FieldLabel } from '../../../shadcn/shadcnField';
import { cn } from '../../../shadcn/utils';
import { GROUP_COLORS, type GroupColorKey } from '../../utils/colors';

export interface GroupColorFieldProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  name?: string;

  value?: GroupColorKey | null;

  onChange?: (value: GroupColorKey | null) => void;

  onBlur?: () => void;

  label?: React.ReactNode;

  error?: string;

  disabled?: boolean;

  className?: string;
}

const swatchClass =
  'size-6 rounded-full transition-transform hover:scale-110 disabled:pointer-events-none disabled:opacity-50';
const selectedClass = 'ring-2 ring-ring ring-offset-2 ring-offset-background';

// Swatch picker over the group palette; the leading "no color" swatch clears the value to null. The ref goes to the
// picked swatch so a form can focus the field, and leaving the swatches marks it touched
export const GroupColorField = React.forwardRef<HTMLButtonElement, GroupColorFieldProps>(
  ({ value, onChange, onBlur, label = 'Color', required, error, disabled, className }, ref) => {
    const labelId = React.useId();
    const picked = value ?? null;

    const handleBlur = (event: React.FocusEvent<HTMLFieldSetElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.();
    };

    return (
      <Field data-disabled={disabled} data-invalid={!!error} className={className}>
        {label && (
          <FieldLabel required={required} id={labelId}>
            {label}
          </FieldLabel>
        )}
        <fieldset
          aria-labelledby={label ? labelId : undefined}
          disabled={disabled}
          onBlur={handleBlur}
          className="m-0 flex min-w-0 flex-wrap items-center gap-2 border-0 p-0"
        >
          <button
            ref={picked === null ? ref : undefined}
            type="button"
            aria-pressed={picked === null}
            title="No color"
            aria-label="No color"
            onClick={() => onChange?.(null)}
            className={cn(
              swatchClass,
              'flex items-center justify-center border border-border text-muted-foreground',
              picked === null && selectedClass,
            )}
          >
            <Ban className="size-3.5" />
          </button>
          {GROUP_COLORS.map((color) => (
            <button
              key={color.key}
              ref={picked === color.key ? ref : undefined}
              type="button"
              aria-pressed={picked === color.key}
              title={color.label}
              aria-label={color.label}
              onClick={() => onChange?.(color.key)}
              style={{ backgroundColor: color.var }}
              className={cn(swatchClass, picked === color.key && selectedClass)}
            />
          ))}
        </fieldset>
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  },
);

GroupColorField.displayName = 'GroupColorField';
