import type { ComponentType, Ref } from 'react';
import type { DistributiveOmit } from '../../types/utility';
import type { ClearableSelectProps, SelectProps } from './Select';
import type { SelectFilterProps } from './SelectFilter';
import type { NoAdditionalKeys, NoSelectFields, SelectFieldKeys, SelectorKeys } from './types';

type SelectorOwnedProps = 'optionsEndpoint' | 'options' | 'params' | 'fieldKeys';

type SelectorRenderingProps = 'transformLabel' | 'transformDescription' | 'renderOption' | 'anchor';

type SelectorFieldKeysProp<TFields extends object, TSource extends string, TKeys extends string> = {
  fieldKeys?: SelectFieldKeys<TFields, TKeys, TSource>;
  ref?: Ref<HTMLButtonElement>;
};

type SelectorRenderOption<
  TFields extends object,
  TSource extends string,
  TKeys extends string,
  TDefaultKeys extends string,
> = NonNullable<SelectProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource>['renderOption']>;

// A usage that passes its own field keys passes its own option row too, so it never shows a row written for other keys
type SelectorOwnFieldKeysProp<
  TFields extends object,
  TSource extends string,
  TKeys extends string,
  TDefaultKeys extends string,
> =
  | { fieldKeys?: undefined; ref?: Ref<HTMLButtonElement> }
  | {
      fieldKeys: SelectFieldKeys<TFields, TKeys, TSource>;
      renderOption: SelectorRenderOption<TFields, TSource, TKeys, TDefaultKeys>;
      ref?: Ref<HTMLButtonElement>;
    };

export type SelectorProps<
  TFields extends object = NoSelectFields,
  TSource extends string = string,
  TKeys extends string = never,
  TDefaultKeys extends string = NoAdditionalKeys,
  TClearable extends boolean = false,
> = Omit<SelectProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource, TClearable>, SelectorOwnedProps> &
  SelectorOwnFieldKeysProp<TFields, TSource, TKeys, TDefaultKeys>;

export type ClearableSelectorProps<
  TFields extends object = NoSelectFields,
  TSource extends string = string,
  TKeys extends string = never,
  TDefaultKeys extends string = NoAdditionalKeys,
  TClearable extends boolean = true,
> = Omit<
  ClearableSelectProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource, TClearable>,
  SelectorOwnedProps
> &
  SelectorOwnFieldKeysProp<TFields, TSource, TKeys, TDefaultKeys>;

export type SelectorFilterProps<
  TFields extends object = NoSelectFields,
  TSource extends string = string,
  TKeys extends string = never,
  TDefaultKeys extends string = NoAdditionalKeys,
> = DistributiveOmit<
  SelectFilterProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource>,
  SelectorOwnedProps | 'name'
> &
  SelectorFieldKeysProp<TFields, TSource, TKeys> & { name?: string };

export type SelectorFilterComponent = ComponentType<DistributiveOmit<SelectorFilterProps, 'fieldKeys'>>;

export type SelectorRendering<TFields extends object, TKeys extends string, TSource extends string = string> = Partial<
  Pick<SelectProps<TFields, TKeys, TSource>, SelectorRenderingProps>
>;

export type SelectorFilterRendering<
  TFields extends object,
  TKeys extends string,
  TSource extends string = string,
> = Partial<Pick<SelectFilterProps<TFields, TKeys, TSource>, 'transformLabel' | 'transformDescription'>>;

export interface SelectorDefaults<TFields extends object, TSource extends string, TDefaultKeys extends string> {
  fieldKeys: SelectFieldKeys<TFields, TDefaultKeys, TSource>;
  rendering?: SelectorRendering<TFields, TDefaultKeys, TSource>;
}

// The field keys and rendering a selector hands its Select: each key the usage passes over the selector's default, and
// the selector's rendering only while the usage keeps the default additionals it was written for
export function selectorProps<
  TFields extends object,
  TSource extends string,
  TKeys extends string,
  TDefaultKeys extends string,
>(
  defaults: SelectorDefaults<TFields, TSource, TDefaultKeys>,
  fieldKeys: SelectFieldKeys<TFields, TKeys, TSource> | undefined,
): SelectorRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> & {
  fieldKeys: SelectFieldKeys<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource>;
} {
  const keepsDefaultAdditionals = fieldKeys?.additionalKeys === undefined;
  return {
    ...(keepsDefaultAdditionals ? defaults.rendering : {}),
    fieldKeys: { ...defaults.fieldKeys, ...fieldKeys },
  } as SelectorRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> & {
    fieldKeys: SelectFieldKeys<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource>;
  };
}

// The field keys and rendering a filter hands its SelectFilter, by the same rules as selectorProps
export function selectorFilterProps<
  TFields extends object,
  TSource extends string,
  TKeys extends string,
  TDefaultKeys extends string,
>(
  defaults: SelectorDefaults<TFields, TSource, TDefaultKeys>,
  fieldKeys: SelectFieldKeys<TFields, TKeys, TSource> | undefined,
): SelectorFilterRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> & {
  fieldKeys: SelectFieldKeys<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource>;
} {
  const { transformLabel, transformDescription, fieldKeys: keys } = selectorProps(defaults, fieldKeys);
  return {
    ...(transformDescription ? { transformDescription } : {}),
    ...(transformLabel ? { transformLabel } : {}),
    fieldKeys: keys,
  } as SelectorFilterRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> & {
    fieldKeys: SelectFieldKeys<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource>;
  };
}
