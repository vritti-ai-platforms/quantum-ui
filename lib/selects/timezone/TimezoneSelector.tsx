import type { Ref } from 'react';
import { Select, type SelectProps } from '../../components/Select/Select';
import type { NoSelectFields } from '../../components/Select/types';
import type { DistributiveOmit } from '../../types/utility';
import { TIMEZONES } from './timezones';

export type TimezoneSelectorProps<TClearable extends boolean = false> = DistributiveOmit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  'optionsEndpoint'
> & { ref?: Ref<HTMLButtonElement> };

// Pre-configured Select for timezone selection with runtime-supported IANA options
export function TimezoneSelector<TClearable extends boolean = false>(props: TimezoneSelectorProps<TClearable>) {
  return (
    <Select<NoSelectFields, never, string, TClearable>
      label="Timezone"
      placeholder="Select timezone"
      searchable
      options={TIMEZONES}
      {...props}
    />
  );
}
