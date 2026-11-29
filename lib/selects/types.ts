import type { Ref } from 'react';
import type { SelectProps } from '../components/Select/Select';
import type { SelectFilterCommonProps, SelectFilterHoldProps } from '../components/Select/SelectFilter';
import type { NoSelectFields } from '../components/Select/types';

type StaticSelectOwnedProps = 'optionsEndpoint' | 'options' | 'params' | 'fieldKeys';

export type StaticSelectorProps<TClearable extends boolean = false> = Omit<
  SelectProps<NoSelectFields, never, string, TClearable>,
  StaticSelectOwnedProps
> & { ref?: Ref<HTMLButtonElement> };

export type StaticFilterProps<TClearable extends boolean = true> = Omit<
  SelectFilterCommonProps<NoSelectFields, never, string, never>,
  StaticSelectOwnedProps | 'name'
> &
  SelectFilterHoldProps<TClearable> & { name?: string; ref?: Ref<HTMLButtonElement> };
