import type { ReactElement } from 'react';
import { Select } from '../../components/Select/Select';
import type { ClearedOption, NoSelectFields, SelectedOption } from '../../components/Select/types';
import type { DistributiveOmit } from '../../types/utility';
import type { CurrencyCode } from '../../utils/currencyCode';
import type { StaticSelectorProps } from '../types';
import { countryCurrency } from './country-currency';
import { ISO_COUNTRY_OPTIONS } from './iso-countries';

export type ISOCountryOption = SelectedOption<NoSelectFields, never>;

export type ISOCountrySelectorProps<TClearable extends boolean = false> = DistributiveOmit<
  StaticSelectorProps<TClearable>,
  'onOptionSelect'
> & {
  // The picked country with its default currency; both are null only when a clearable select is cleared
  onOptionSelect?: (
    option: ClearedOption<ISOCountryOption, TClearable>,
    currency: ClearedOption<CurrencyCode, TClearable>,
  ) => void;
};

// What the implementation reads: the handler as a method, so every usage's handler (whose nulls follow its `clearable`)
// fits it
type ISOCountrySelectorImplProps = DistributiveOmit<StaticSelectorProps<boolean>, 'onOptionSelect'> & {
  onOptionSelect?(option: ISOCountryOption | null, currency: CurrencyCode | null): void;
};

// Pre-configured Select for ISO 3166-1 alpha-2 country selection with a baked-in static list; a pick also hands over the
// country's default currency
export function ISOCountrySelector<TClearable extends boolean = false>(
  props: ISOCountrySelectorProps<TClearable>,
): ReactElement;
export function ISOCountrySelector({ onOptionSelect, ...props }: ISOCountrySelectorImplProps) {
  return (
    <Select<NoSelectFields, never, string, boolean>
      label="Country"
      placeholder="Select country"
      searchable
      {...props}
      onOptionSelect={
        onOptionSelect && ((option) => onOptionSelect(option, option && countryCurrency(String(option.value))))
      }
      options={ISO_COUNTRY_OPTIONS}
    />
  );
}
