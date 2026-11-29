import type { Ref } from 'react';
import { Select, type SelectProps } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { DistributiveOmit } from '../../types/utility';
import { LOCALES } from './locales';

export type LocaleSelectorProps<TClearable extends boolean = false> = DistributiveOmit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  'optionsEndpoint'
> & { ref?: Ref<HTMLButtonElement> };

// Pre-configured Select for locale selection with local searchable options
export function LocaleSelector<TClearable extends boolean = false>(props: LocaleSelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Language"
      placeholder="Select language"
      searchable
      options={LOCALES}
      {...props}
    />
  );
}
