import { SelectFilter } from '../../components/Select/SelectFilter';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticFilterProps } from '../types';
import { ISO_COUNTRY_OPTIONS } from './iso-countries';

export type ISOCountryFilterProps<TClearable extends boolean = true> = StaticFilterProps<TClearable>;

// Pre-configured SelectFilter for ISO 3166-1 alpha-2 country filtering with a baked-in static list
export function ISOCountryFilter<TClearable extends boolean = true>(props: ISOCountryFilterProps<TClearable>) {
  return (
    <SelectFilter<NoSelectFields, never, string, TClearable>
      name="country"
      label="Country"
      placeholder="Select country"
      {...props}
      options={ISO_COUNTRY_OPTIONS}
    />
  );
}
ISOCountryFilter.displayName = 'ISOCountryFilter';
ISOCountryFilter.defaultLabel = 'Country';
ISOCountryFilter.defaultName = 'country';
