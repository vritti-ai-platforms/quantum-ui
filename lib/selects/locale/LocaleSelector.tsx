import { Select } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticSelectorProps } from '../types';
import { LOCALES } from './locales';

export type LocaleSelectorProps<TClearable extends boolean = false> = StaticSelectorProps<TClearable>;

// Pre-configured Select for locale selection with local searchable options
export function LocaleSelector<TClearable extends boolean = false>(props: LocaleSelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Language"
      placeholder="Select language"
      searchable
      {...props}
      options={LOCALES}
    />
  );
}
