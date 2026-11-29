import { Select } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { CurrencyCode } from '../../utils/currencyCode';
import type { StaticSelectorProps } from '../types';
import { currencyOptions } from './currency-options';

export type CurrencySelectorProps<TClearable extends boolean = false> = StaticSelectorProps<TClearable> & {
  excludeCodes?: CurrencyCode[];
  includeCodes?: CurrencyCode[];
};

// A currency picker over the ISO 4217 list, kept to `includeCodes` (e.g. a supplier's) and without `excludeCodes`
export function CurrencySelector<TClearable extends boolean = false>({
  excludeCodes,
  includeCodes,
  ...props
}: CurrencySelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Currency"
      placeholder="Select currency"
      searchable
      {...props}
      options={currencyOptions(includeCodes, excludeCodes)}
    />
  );
}
