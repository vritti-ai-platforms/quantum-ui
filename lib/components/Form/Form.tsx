import type { UseMutationResult } from '@tanstack/react-query';
import type React from 'react';
import { Children, cloneElement, Fragment, isValidElement, useCallback } from 'react';
import {
  Controller,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
  FormProvider,
  type PathValue,
  type SubmitHandler,
  type UseFormReturn,
} from 'react-hook-form';
import type { Country } from 'react-phone-number-input';
import type { ZodType } from 'zod';
import { cn } from '../../../shadcn/utils';
import { axios } from '../../utils/axios';
import { type FieldMapping, mapApiErrorsToForm } from '../../utils/formHelpers';
import { isRequiredField, schemaOfResolver } from '../../utils/zodSchema';
import { Alert } from '../Alert';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { CheckboxGroup } from '../CheckboxGroup';
import { DatePicker } from '../Date';
import { DateRangePicker } from '../DateRange';
import { DateTimePicker } from '../DateTime';
import { DateTimeRangePicker } from '../DateTimeRange';
import { PhoneField } from '../PhoneField';
import { RadioGroup } from '../RadioGroup';
import { Switch } from '../Switch';
import { UploadFile } from '../UploadFile';
import type { FieldGateProps } from './fieldPermissions';

// Re-export Controller for explicit usage
export { Controller } from 'react-hook-form';

// The props processChildren reads off a child; the rest pass through to the clone untouched
interface FormChildProps {
  name?: unknown;
  required?: boolean;
  permission?: string;
  'data-cancel'?: unknown;
  type?: unknown;
  children?: React.ReactNode;
  [prop: string]: unknown;
}

// A field's own onChange runs after the form's, so a page can react to one field (clear a dependent one, follow a date)
// in its handler instead of an effect watching it
function withOwnChange<TField extends { onChange: (...args: never[]) => void }>(field: TField, own: unknown): TField {
  if (typeof own !== 'function') return field;
  return {
    ...field,
    onChange: (...args: Parameters<TField['onChange']>) => {
      field.onChange(...args);
      own(...args);
    },
  };
}

// Recursively process children to wrap form fields with Controller and inject loading state into submit buttons
function processChildren<
  TFieldValues extends FieldValues = FieldValues,
  _TContext = unknown,
  TTransformedValues extends FieldValues | undefined = TFieldValues,
>(
  children: React.ReactNode,
  control: ControllerProps<TFieldValues, FieldPath<TFieldValues>, TTransformedValues>['control'],
  isRequired: (name: string) => boolean,
  isSubmitting: boolean,
  setValue: UseFormReturn<TFieldValues, _TContext, TTransformedValues>['setValue'],
  onCancel?: () => void,
  reset?: UseFormReturn<TFieldValues, _TContext, TTransformedValues>['reset'],
): React.ReactNode {
  return Children.map(children, (node) => {
    // Handle non-element children (strings, numbers, null, etc.)
    if (!isValidElement(node)) {
      return node;
    }

    const child = node as React.ReactElement<FormChildProps>;
    const childProps = child.props;
    const isFragment = child.type === Fragment;

    // A range picker holds two fields, its start under fromName and its end under toName; an empty end is null, as a
    // cleared DatePicker is
    const isRangePicker = child.type === DateRangePicker || child.type === DateTimeRangePicker;
    if (isRangePicker && typeof childProps.fromName === 'string' && typeof childProps.toName === 'string') {
      const fromName = childProps.fromName as FieldPath<TFieldValues>;
      const toName = childProps.toName as FieldPath<TFieldValues>;
      const gate: FieldGateProps = { permission: childProps.permission };

      return (
        <Controller
          key={`${fromName}:${toName}`}
          {...gate}
          control={control}
          name={fromName}
          render={({ field: from, fieldState: fromState }) => (
            <Controller
              control={control}
              name={toName}
              render={({ field: to, fieldState: toState }) => {
                const error = fromState.error ?? toState.error;
                return cloneElement(child, {
                  ...childProps,
                  required: childProps.required ?? isRequired(fromName),
                  value: { from: from.value ?? undefined, to: to.value ?? undefined },
                  onValueChange: (range?: { from?: string; to?: string }) => {
                    from.onChange(range?.from ?? null);
                    to.onChange(range?.to ?? null);
                  },
                  onBlur: () => {
                    from.onBlur();
                    to.onBlur();
                  },
                  ref: from.ref,
                  error: error?.message || (error ? 'Invalid' : undefined),
                });
              }}
            />
          )}
        />
      );
    }

    // Handle form fields with name prop (but not Fragments)
    if (!isFragment && childProps.name && typeof childProps.name === 'string') {
      const name = childProps.name as FieldPath<TFieldValues>;
      // Carried on the Controller element so FormSection can still read the field's gate after wiring
      const gate: FieldGateProps = { permission: childProps.permission };

      return (
        <Controller
          key={name}
          {...gate}
          control={control}
          name={name}
          render={({ field, fieldState }) => {
            // Check if this is a Checkbox, Switch, RadioGroup, or CheckboxGroup component
            const isCheckbox = child.type === Checkbox;
            const isSwitch = child.type === Switch;
            const isRadioGroup = child.type === RadioGroup;
            const isCheckboxGroup = child.type === CheckboxGroup;
            const isPhone = child.type === PhoneField;
            const isDatePicker = child.type === DatePicker;
            const isDateTimePicker = child.type === DateTimePicker;

            const fieldProps =
              isCheckbox || isSwitch
                ? {
                    checked: field.value,
                    onCheckedChange: field.onChange,
                    onBlur: field.onBlur,
                    ref: field.ref,
                  }
                : isRadioGroup || isCheckboxGroup
                  ? {
                      value: field.value,
                      onValueChange: field.onChange,
                      onBlur: field.onBlur,
                    }
                  : isDatePicker
                    ? {
                        value: field.value,
                        onValueChange: field.onChange,
                        onBlur: field.onBlur,
                        ref: field.ref,
                      }
                    : isDateTimePicker
                      ? {
                          value: field.value,
                          onValueChange: field.onChange,
                          onBlur: field.onBlur,
                          ref: field.ref,
                        }
                      : isPhone
                        ? {
                            ...field,
                            onCountryChange: (country: Country | undefined) => {
                              setValue(
                                `${name}Country` as FieldPath<TFieldValues>,
                                country as PathValue<TFieldValues, FieldPath<TFieldValues>>,
                              );
                            },
                          }
                        : withOwnChange(field, childProps.onChange);

            const isUploadFile = child.type === UploadFile;

            // An object field (AddressField) shows each part's message on that part: it gets the nested errors, and
            // only a message about the whole value as `error`
            if ((child.type as { takesNestedErrors?: boolean }).takesNestedErrors) {
              return cloneElement(child, {
                ...childProps,
                required: childProps.required ?? isRequired(name),
                ...withOwnChange(field, childProps.onChange),
                error: fieldState.error?.message,
                errors: fieldState.error,
                name: undefined,
              });
            }

            return cloneElement(child, {
              ...childProps,
              required: childProps.required ?? isRequired(name),
              ...fieldProps,
              error: fieldState.error?.message || (fieldState.error ? 'Invalid' : undefined),
              name: undefined, // Remove name to avoid passing it to the underlying input
              ...(isUploadFile ? { isLoading: isSubmitting } : {}),
            });
          }}
        />
      );
    }

    // Handle cancel buttons - wire up form.reset() + onCancel callback
    if (childProps['data-cancel'] && onCancel && reset) {
      return cloneElement(child, {
        ...childProps,
        onClick: () => {
          reset();
          onCancel();
        },
      });
    }

    // Handle submit buttons - inject loading state via isLoading prop
    if (childProps.type === 'submit') {
      const isButtonElement =
        child.type === Button ||
        (typeof child.type === 'function' && (child.type as { displayName?: string }).displayName === 'Button');

      if (isButtonElement) {
        return cloneElement(child, {
          ...childProps,
          isLoading: isSubmitting,
        });
      }
    }

    // Handle React Fragments - process their children directly
    if (isFragment) {
      return processChildren(childProps.children, control, isRequired, isSubmitting, setValue, onCancel, reset);
    }

    // Recurse into children for container elements (divs, FieldGroups, etc.)
    if (childProps.children != null) {
      return cloneElement(child, {
        ...childProps,
        children: processChildren(childProps.children, control, isRequired, isSubmitting, setValue, onCancel, reset),
      });
    }

    // Return unchanged if no name prop and no children
    return child;
  });
}

export interface FormProps<
  TFieldValues extends FieldValues = FieldValues,
  // biome-ignore lint/suspicious/noExplicitAny: mirrors react-hook-form's own `TContext = any` default, so a form whose resolver takes a typed context still fits an unparameterised FormProps
  TContext = any,
  TTransformedValues extends FieldValues | undefined = TFieldValues,
  TMutationData = unknown,
  TMutationError = Error,
  // biome-ignore lint/suspicious/noExplicitAny: a form without a mutation has no variables type to infer, and any mutation's variables must still fit an unparameterised FormProps (its mutate takes them contravariantly)
  TMutationVariables = any,
> extends Omit<React.FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> {
  form: UseFormReturn<TFieldValues, TContext, TTransformedValues>;

  onSubmit?: Parameters<UseFormReturn<TFieldValues, TContext, TTransformedValues>['handleSubmit']>[0];

  children: React.ReactNode;

  rootErrorPosition?: 'top' | 'bottom';

  rootErrorClassName?: string;

  rootErrorAction?: React.ReactNode;

  fieldMapping?: FieldMapping;

  mutation?: UseMutationResult<TMutationData, TMutationError, TMutationVariables, unknown>;

  transformSubmit?: (
    data: TTransformedValues extends undefined ? TFieldValues : TTransformedValues,
  ) => TMutationVariables;

  resetOnSuccess?: boolean;

  onCancel?: () => void;

  // The schema the form's fields are marked required from, for a form whose resolver is not zodResolver(schema) itself
  // (one built anew on each validation); otherwise the resolver's schema is read
  schema?: ZodType;
}

// Smart Form component that automatically wraps children with Controller
export function Form<
  TFieldValues extends FieldValues = FieldValues,
  // biome-ignore lint/suspicious/noExplicitAny: mirrors react-hook-form's own `TContext = any` default, so a form whose resolver takes a typed context still fits an unparameterised FormProps
  TContext = any,
  TTransformedValues extends FieldValues | undefined = TFieldValues,
  TMutationData = unknown,
  TMutationError = Error,
  // biome-ignore lint/suspicious/noExplicitAny: a form without a mutation has no variables type to infer, and any mutation's variables must still fit an unparameterised FormProps (its mutate takes them contravariantly)
  TMutationVariables = any,
>({
  form,
  onSubmit,
  children,
  rootErrorPosition = 'bottom',
  rootErrorClassName,
  rootErrorAction,
  fieldMapping,
  mutation,
  transformSubmit,
  resetOnSuccess,
  onCancel,
  schema,
  className,
  ...props
}: FormProps<TFieldValues, TContext, TTransformedValues, TMutationData, TMutationError, TMutationVariables>) {
  // Compute isSubmitting from both form state and mutation state
  const isSubmitting = form.formState.isSubmitting || (mutation?.isPending ?? false);

  // Wrap the submit handler with automatic error mapping; the mutation's own callbacks fire automatically
  const wrappedOnSubmit = useCallback(
    async (data: TTransformedValues extends undefined ? TFieldValues : TTransformedValues) => {
      // Suppress error toasts during form submission — Form handles errors inline
      const interceptorId = axios.interceptors.request.use((config) => ({
        ...config,
        showErrorToast: false,
      }));

      try {
        if (mutation) {
          const variables = transformSubmit ? transformSubmit(data) : data;
          // mutateAsync will trigger the mutation's onSuccess/onError callbacks
          await mutation.mutateAsync(variables as TMutationVariables);
        } else if (onSubmit) {
          await onSubmit(data as TTransformedValues);
        }

        // Reset form after successful submission (default: true)
        if (resetOnSuccess !== false) form.reset();
      } catch (error) {
        // Map API errors to form fields — mapApiErrorsToForm extracts the axios error structure internally
        mapApiErrorsToForm(error, form as unknown as UseFormReturn<TFieldValues>, {
          fieldMapping,
        });
        // Log error for debugging
        console.error('[Form Submission Error]', error);
        // Error is swallowed, not re-thrown (mutation's onError already fired)
      } finally {
        axios.interceptors.request.eject(interceptorId);
      }
    },
    [onSubmit, mutation, transformSubmit, fieldMapping, form, resetOnSuccess],
  );

  const handleSubmit = form.handleSubmit(wrappedOnSubmit as SubmitHandler<TTransformedValues>);

  // Process children recursively to automatically wrap with Controller
  // A field is required when the form's schema (for a union, the option its current values pick) rejects every empty
  // value for it; an explicit `required` wins
  const requiredSchema = schema ?? schemaOfResolver(form.control._options.resolver);
  const isRequired = (name: string) =>
    requiredSchema ? isRequiredField(requiredSchema, name, form.getValues()) : false;
  const processedChildren = processChildren(
    children,
    form.control,
    isRequired,
    isSubmitting,
    form.setValue,
    onCancel,
    form.reset,
  );

  const childArray = Children.toArray(processedChildren);
  const actionsIndex = childArray.findIndex(
    (child) => isValidElement(child) && (child.type as { displayName?: string })?.displayName === 'DialogActions',
  );
  const hasActions = actionsIndex !== -1;
  const bodyChildren = hasActions ? childArray.filter((_, index) => index !== actionsIndex) : processedChildren;
  const actions = hasActions ? childArray[actionsIndex] : null;

  const topError =
    rootErrorPosition === 'top' && form.formState.errors.root ? (
      <Alert
        variant="destructive"
        title={form.formState.errors.root.type || 'Error'}
        description={form.formState.errors.root.message}
        action={rootErrorAction}
        className={cn('mb-4', rootErrorClassName)}
      />
    ) : null;
  const bottomError =
    rootErrorPosition === 'bottom' && form.formState.errors.root ? (
      <Alert
        variant="destructive"
        title={form.formState.errors.root.type || 'Error'}
        description={form.formState.errors.root.message}
        action={rootErrorAction}
        className={cn('mt-4', rootErrorClassName)}
      />
    ) : null;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={handleSubmit}
        className={cn(hasActions ? 'flex min-h-0 flex-1 flex-col' : 'space-y-4', className)}
        {...props}
      >
        {hasActions ? (
          <>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4">
              {topError}
              {bodyChildren}
              {bottomError}
            </div>
            {actions}
          </>
        ) : (
          <>
            {topError}
            {processedChildren}
            {bottomError}
          </>
        )}
      </form>
    </FormProvider>
  );
}

Form.displayName = 'Form';
