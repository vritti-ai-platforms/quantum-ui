import type { Ref } from 'react';
import { Select, type SelectProps } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { DistributiveOmit } from '../../types/utility';
import { CURRENCIES } from './currencies';

export type CurrencySelectorProps<TClearable extends boolean = false> = DistributiveOmit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  'optionsEndpoint'
> & {
  excludeCodes?: string[];
  ref?: Ref<HTMLButtonElement>;
};

// Pre-configured Select for currency selection with local searchable options
export function CurrencySelector<TClearable extends boolean = false>({
  excludeCodes,
  ...props
}: CurrencySelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Currency"
      placeholder="Select currency"
      searchable
      options={
        excludeCodes && excludeCodes.length > 0
          ? CURRENCIES.filter((c) => !excludeCodes.includes(String(c.value)))
          : CURRENCIES
      }
      {...props}
    />
  );
}
