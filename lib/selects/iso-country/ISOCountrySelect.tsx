import { forwardRef, type Ref } from 'react';
import { Select, type SelectProps } from '../../components/Select/Select';
import { SelectFilter, type SelectFilterProps } from '../../components/Select/SelectFilter';
import type { NoSelectFields, SelectOption } from '../../components/Select/types';
import type { DistributiveOmit } from '../../types/utility';
import { countryFlag, ISO_COUNTRIES } from './iso-countries';

// Base Select has no custom option render slot, so the flag is baked into the label string.
const ISO_COUNTRY_OPTIONS: SelectOption[] = ISO_COUNTRIES.map(({ code, name }) => ({
  value: code,
  label: `${countryFlag(code)} ${name}`,
}));

export type ISOCountrySelectProps<TClearable extends boolean = false> = DistributiveOmit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  'optionsEndpoint' | 'options'
> & { ref?: Ref<HTMLButtonElement> };

// Pre-configured Select for ISO 3166-1 alpha-2 country selection with a baked-in static list.
export function ISOCountrySelect<TClearable extends boolean = false>(props: ISOCountrySelectProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Country"
      placeholder="Select country"
      searchable
      options={ISO_COUNTRY_OPTIONS}
      {...props}
    />
  );
}

export type ISOCountryFilterProps = DistributiveOmit<SelectFilterProps, 'optionsEndpoint' | 'options' | 'name'> & {
  name?: string;
};

// Pre-configured SelectFilter for ISO 3166-1 alpha-2 country filtering with a baked-in static list.
export const ISOCountryFilter = Object.assign(
  forwardRef<HTMLButtonElement, ISOCountryFilterProps>((props, ref) => (
    <SelectFilter
      ref={ref}
      name="country"
      label="Country"
      placeholder="Select country"
      options={ISO_COUNTRY_OPTIONS}
      {...props}
    />
  )),
  { displayName: 'ISOCountryFilter', defaultLabel: 'Country', defaultName: 'country' },
);
