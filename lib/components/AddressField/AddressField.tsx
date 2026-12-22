import {
  ADDRESS_MAX_LENGTHS,
  type AddressFormat,
  type AddressInput,
  type AddressPart,
  AddressPartValues,
  addressFormat,
  findRegion,
} from '@vritti/country-rules/address';
import React from 'react';
import { FieldDescription, FieldError, FieldLegend, FieldSet } from '../../../shadcn/shadcnField';
import { cn } from '../../../shadcn/utils';
import { ISOCountrySelector } from '../../selects/iso-country/ISOCountrySelector';
import { withDisabledTip } from '../../utils/disabledTip';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';
import { Select, type SelectValue } from '../Select';
import { TextField } from '../TextField';

// The messages for each part, as react-hook-form nests them under an object field
export type AddressFieldErrors = Partial<Record<AddressPart | 'countryCode', { message?: string }>>;

export interface AddressFieldProps {
  // Marks the field as needing a value: a marker on its label and aria-required on its control
  required?: boolean;
  name?: string;

  value?: AddressInput;

  onChange?: (value: AddressInput) => void;

  onBlur?: () => void;

  /** Fixes the country: no country picker, and every value carries this country */
  countryCode?: string;

  label?: React.ReactNode;

  description?: React.ReactNode;

  /** A message about the address as a whole */
  error?: string;

  /** A message per part; Form passes the field's nested errors here */
  errors?: AddressFieldErrors;

  disabled?: boolean;

  disabledTip?: string;

  className?: string;

  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

const AUTOCOMPLETE: Record<AddressPart, string> = {
  line1: 'address-line1',
  line2: 'address-line2',
  dependentLocality: 'address-level3',
  city: 'address-level2',
  region: 'address-level1',
  postalCode: 'postal-code',
};

const ROW_COLUMNS: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
};

// The parts of an address kept when its country changes: the lines, city and suburb carry over, the region and postal
// code belong to the old country
function moveToCountry(value: AddressInput, format: AddressFormat): AddressInput {
  const used = new Set(format.rows.flat());
  const next: AddressInput = { countryCode: format.countryCode };
  for (const part of [
    AddressPartValues.LINE1,
    AddressPartValues.LINE2,
    AddressPartValues.DEPENDENT_LOCALITY,
    AddressPartValues.CITY,
  ]) {
    if (used.has(part) && value[part] !== undefined) next[part] = value[part];
  }
  return next;
}

// An address entered in its country's own layout: the parts, their names, which are required, the postal code format
// and the list of regions all follow Google's address data for the country. Check it with zodAddressField
export const AddressField = Object.assign(
  React.forwardRef<HTMLInputElement, AddressFieldProps>(
    (
      {
        name: _name,
        value,
        onChange,
        onBlur,
        countryCode: fixedCountryCode,
        label,
        required,
        description,
        error,
        errors,
        disabled: disabledProp,
        disabledTip,
        className,
        permission,
      },
      ref,
    ) => {
      const gate = usePermission(permission);
      const { granted, locked, reason } = gate;
      const countryCode = fixedCountryCode ?? value?.countryCode;
      const format = React.useMemo(() => (countryCode ? addressFormat(countryCode) : undefined), [countryCode]);
      const regionOptions = React.useMemo(
        () => format?.regions.map((region) => ({ value: region.value, label: region.label })) ?? [],
        [format],
      );

      // render = role: the role doesn't grant this field, so it doesn't exist for this user
      if (!granted) {
        return null;
      }

      // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
      const disabled = disabledProp || locked;
      const tip = locked ? lockedTip(gate) : disabledTip;
      const hasError = !!error || Object.values(errors ?? {}).some((partError) => partError?.message);

      const changePart = (part: AddressPart, partValue: string) =>
        onChange?.({ ...value, countryCode, [part]: partValue });

      const changeCountry = (next: SelectValue) => {
        if (typeof next !== 'string' || next === value?.countryCode) return;
        onChange?.(moveToCountry(value ?? {}, addressFormat(next)));
      };

      const renderPart = (part: AddressPart, partFormat: AddressFormat) => {
        const partName = partFormat.names[part];
        const required = partFormat.required.includes(part);
        const partError = errors?.[part]?.message;

        if (part === AddressPartValues.REGION && partFormat.regions.length > 0) {
          const region = value?.region ? findRegion(partFormat, value.region) : undefined;
          return (
            <Select
              key={part}
              label={partName.label}
              placeholder={`Select ${partName.noun}`}
              options={regionOptions}
              searchable
              clearable={!required}
              value={region?.value ?? null}
              onChange={(next: SelectValue) => changePart(part, typeof next === 'string' ? next : '')}
              disabled={disabled}
              error={partError}
            />
          );
        }

        const isPostalCode = part === AddressPartValues.POSTAL_CODE;
        return (
          <TextField
            key={part}
            ref={part === AddressPartValues.LINE1 ? ref : undefined}
            label={partName.label}
            value={value?.[part] ?? ''}
            onChange={(event) => changePart(part, event.target.value)}
            onBlur={onBlur}
            required={required}
            maxLength={ADDRESS_MAX_LENGTHS[part]}
            placeholder={isPostalCode && partFormat.postalCode ? `e.g. ${partFormat.postalCode.example}` : undefined}
            autoComplete={AUTOCOMPLETE[part]}
            autoCapitalize={isPostalCode ? 'characters' : undefined}
            disabled={disabled}
            error={partError}
          />
        );
      };

      return (
        <FieldSet data-invalid={hasError || undefined} className={className}>
          {label && (
            <FieldLegend required={required} variant="label" className={cn(locked && 'flex items-center gap-1.5')}>
              {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
              {label}
            </FieldLegend>
          )}
          {description && <FieldDescription>{description}</FieldDescription>}
          {withDisabledTip(
            <div className="flex w-full flex-col gap-4">
              {!fixedCountryCode && (
                <ISOCountrySelector
                  value={value?.countryCode ?? null}
                  onChange={changeCountry}
                  disabled={disabled}
                  error={errors?.countryCode?.message}
                />
              )}
              {format?.rows.map((row) => (
                <div key={row.join('-')} className={cn('grid grid-cols-1 gap-4', ROW_COLUMNS[row.length])}>
                  {row.map((part) => renderPart(part, format))}
                </div>
              ))}
            </div>,
            tip,
            disabled,
            'block w-full',
          )}
          {error && <FieldError>{error}</FieldError>}
        </FieldSet>
      );
    },
  ),
  {
    displayName: 'AddressField',
    // Tells Form to hand this field its nested per-part errors as `errors`
    takesNestedErrors: true,
  },
);
