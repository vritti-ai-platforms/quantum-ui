import { Select } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { StaticSelectorProps } from '../types';
import { TIMEZONES } from './timezones';

export type TimezoneSelectorProps<TClearable extends boolean = false> = StaticSelectorProps<TClearable>;

// Pre-configured Select for timezone selection with runtime-supported IANA options
export function TimezoneSelector<TClearable extends boolean = false>(props: TimezoneSelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Timezone"
      placeholder="Select timezone"
      searchable
      {...props}
      options={TIMEZONES}
    />
  );
}
