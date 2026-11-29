import { SelectFilter } from '../../components/Select/SelectFilter';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticFilterProps } from '../types';
import { TIMEZONES } from './timezones';

export type TimezoneFilterProps<TClearable extends boolean = true> = StaticFilterProps<TClearable>;

// Pre-configured SelectFilter for timezone filtering with runtime-supported IANA options
export function TimezoneFilter<TClearable extends boolean = true>(props: TimezoneFilterProps<TClearable>) {
  return (
    <SelectFilter<NoSelectFields, never, string, TClearable>
      name="timezone"
      label="Timezone"
      placeholder="Select timezone"
      {...props}
      options={TIMEZONES}
    />
  );
}
TimezoneFilter.displayName = 'TimezoneFilter';
TimezoneFilter.defaultLabel = 'Timezone';
TimezoneFilter.defaultName = 'timezone';
