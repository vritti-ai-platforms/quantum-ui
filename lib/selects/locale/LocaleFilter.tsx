import { SelectFilter } from '../../components/Select/SelectFilter';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticFilterProps } from '../types';
import { LOCALES } from './locales';

export type LocaleFilterProps<TClearable extends boolean = true> = StaticFilterProps<TClearable>;

// Pre-configured SelectFilter for locale filtering with static local options
export function LocaleFilter<TClearable extends boolean = true>(props: LocaleFilterProps<TClearable>) {
  return (
    <SelectFilter<NoSelectFields, never, string, TClearable>
      name="locale"
      label="Language"
      placeholder="Select language"
      {...props}
      options={LOCALES}
    />
  );
}
LocaleFilter.displayName = 'LocaleFilter';
LocaleFilter.defaultLabel = 'Language';
LocaleFilter.defaultName = 'locale';
