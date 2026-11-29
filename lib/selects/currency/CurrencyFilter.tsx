import { SelectFilter } from '../../components/Select/SelectFilter';
import type { NoSelectFields } from '../../components/Select/types';
import type { CurrencyCode } from '../../utils/currencyCode';
import type { StaticFilterProps } from '../types';
import { currencyOptions } from './currency-options';

export type CurrencyFilterProps<TClearable extends boolean = true> = StaticFilterProps<TClearable> & {
  excludeCodes?: CurrencyCode[];
  includeCodes?: CurrencyCode[];
};

// A filter by currency over the ISO 4217 list, kept to `includeCodes` and without `excludeCodes`
export function CurrencyFilter<TClearable extends boolean = true>({
  excludeCodes,
  includeCodes,
  ...props
}: CurrencyFilterProps<TClearable>) {
  return (
    <SelectFilter<NoSelectFields, never, string, TClearable>
      name="currency"
      label="Currency"
      placeholder="Select currency"
      {...props}
      options={currencyOptions(includeCodes, excludeCodes)}
    />
  );
}
CurrencyFilter.displayName = 'CurrencyFilter';
CurrencyFilter.defaultLabel = 'Currency';
CurrencyFilter.defaultName = 'currency';
