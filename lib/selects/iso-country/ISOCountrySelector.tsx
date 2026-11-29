import { Select } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticSelectorProps } from '../types';
import { ISO_COUNTRY_OPTIONS } from './iso-countries';

export type ISOCountrySelectorProps<TClearable extends boolean = false> = StaticSelectorProps<TClearable>;

// Pre-configured Select for ISO 3166-1 alpha-2 country selection with a baked-in static list
export function ISOCountrySelector<TClearable extends boolean = false>(props: ISOCountrySelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Country"
      placeholder="Select country"
      searchable
      {...props}
      options={ISO_COUNTRY_OPTIONS}
    />
  );
}
