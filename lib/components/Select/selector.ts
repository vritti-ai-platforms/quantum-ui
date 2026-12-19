import type { ComponentType, Ref } from 'react';
import type { SelectProps } from './Select';
import type { SelectFilterCommonProps, SelectFilterHoldProps, SelectFilterProps } from './SelectFilter';
import type {
  AnySelectFieldKeys,
  NoAdditionalKeys,
  NoSelectFields,
  SelectFieldKeys,
  SelectorKeys,
  SelectSortFieldKeys,
} from './types';

type SelectorOwnedProps = 'optionsEndpoint' | 'options' | 'params' | 'fieldKeys';

type SelectorRenderingProps = 'transformLabel' | 'transformDescription' | 'renderOption' | 'anchor';

type SelectorRenderOption<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
> = NonNullable<SelectProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource>['renderOption']>;

type SelectorFilterRenderOption<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
> = NonNullable<SelectFilterProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource>['renderOption']>;

// A usage that passes its own field keys passes its own option row too, so it never shows a row written for other keys
type SelectorOwnFieldKeysProp<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
  TSort extends string,
> =
  | { fieldKeys?: SelectSortFieldKeys<TSort>; ref?: Ref<HTMLButtonElement> }
  | {
      fieldKeys: SelectFieldKeys<TFields, TKeys, TSource, TSort>;
      renderOption: SelectorRenderOption<TFields, TKeys, TSource, TDefaultKeys>;
      ref?: Ref<HTMLButtonElement>;
    };

// The same rule for a filter: its own field keys beyond a sort come with its own option row
type SelectorFilterOwnFieldKeysProp<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
  TSort extends string,
> =
  | { fieldKeys?: SelectSortFieldKeys<TSort>; ref?: Ref<HTMLButtonElement> }
  | {
      fieldKeys: SelectFieldKeys<TFields, TKeys, TSource, TSort>;
      renderOption: SelectorFilterRenderOption<TFields, TKeys, TSource, TDefaultKeys>;
      ref?: Ref<HTMLButtonElement>;
    };

export type SelectorProps<
  TFields extends object = NoSelectFields,
  TKeys extends string = never,
  TSource extends string = string,
  TDefaultKeys extends string = NoAdditionalKeys,
  TClearable extends boolean = false,
  TSort extends string = never,
> = Omit<
  SelectProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource, TClearable, TSort>,
  SelectorOwnedProps
> &
  SelectorOwnFieldKeysProp<TFields, TKeys, TSource, TDefaultKeys, TSort>;

export type SelectorFilterProps<
  TFields extends object = NoSelectFields,
  TKeys extends string = never,
  TSource extends string = string,
  TDefaultKeys extends string = NoAdditionalKeys,
  TClearable extends boolean = true,
  TSort extends string = never,
> = Omit<
  SelectFilterCommonProps<TFields, NoInfer<SelectorKeys<TKeys, TDefaultKeys>>, TSource, TSort>,
  SelectorOwnedProps | 'name'
> &
  SelectFilterHoldProps<TClearable> &
  SelectorFilterOwnFieldKeysProp<TFields, TKeys, TSource, TDefaultKeys, TSort> & { name?: string };

export type SelectorFilterComponent = ComponentType<
  Omit<SelectFilterCommonProps<NoSelectFields, never, string, never>, SelectorOwnedProps | 'name'> &
    SelectFilterHoldProps<boolean> & { name?: string; ref?: Ref<HTMLButtonElement> }
>;

export type SelectorRendering<TFields extends object, TKeys extends string, TSource extends string = string> = Partial<
  Pick<SelectProps<TFields, TKeys, TSource>, SelectorRenderingProps>
>;

export type SelectorFilterRendering<
  TFields extends object,
  TKeys extends string,
  TSource extends string = string,
> = Partial<
  Pick<SelectFilterProps<TFields, TKeys, TSource>, 'transformLabel' | 'transformDescription' | 'renderOption'>
>;

export interface SelectorDefaults<
  TFields extends object,
  TDefaultKeys extends string,
  TSource extends string,
  TSort extends string = never,
> {
  fieldKeys: SelectFieldKeys<TFields, TDefaultKeys, TSource, TSort>;
  rendering?: SelectorRendering<TFields, TDefaultKeys, TSource>;
}

type SelectorFieldKeysResult<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
  TSort extends string,
> = {
  fieldKeys: SelectFieldKeys<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource, TSort>;
};

const SORT_FIELD_KEYS: ReadonlySet<string> = new Set<keyof AnySelectFieldKeys>(['orderByKey', 'orderDirection']);

// Whether a usage's field keys leave the option rows as the selector wrote them: none passed, or only a sort
function keepsDefaultRows(fieldKeys: AnySelectFieldKeys | undefined): boolean {
  if (fieldKeys === undefined) return true;
  return Object.entries(fieldKeys).every(([key, value]) => value === undefined || SORT_FIELD_KEYS.has(key));
}

// The field keys and rendering a selector hands its Select: each key the usage passes over the selector's default, and
// the selector's rendering only while the usage passes no field keys of its own beyond a sort
export function selectorProps<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
  TSort extends string = never,
>(
  defaults: SelectorDefaults<TFields, TDefaultKeys, TSource, TSort>,
  fieldKeys: SelectFieldKeys<TFields, TKeys, TSource, TSort> | undefined,
): SelectorRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> &
  SelectorFieldKeysResult<TFields, TKeys, TSource, TDefaultKeys, TSort> {
  return {
    ...(keepsDefaultRows(fieldKeys) ? defaults.rendering : {}),
    fieldKeys: { ...defaults.fieldKeys, ...fieldKeys },
  } as SelectorRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> &
    SelectorFieldKeysResult<TFields, TKeys, TSource, TDefaultKeys, TSort>;
}

// The field keys and rendering a filter hands its SelectFilter, by the same rules as selectorProps
export function selectorFilterProps<
  TFields extends object,
  TKeys extends string,
  TSource extends string,
  TDefaultKeys extends string,
  TSort extends string = never,
>(
  defaults: SelectorDefaults<TFields, TDefaultKeys, TSource, TSort>,
  fieldKeys: SelectFieldKeys<TFields, TKeys, TSource, TSort> | undefined,
): SelectorFilterRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> &
  SelectorFieldKeysResult<TFields, TKeys, TSource, TDefaultKeys, TSort> {
  const { transformLabel, transformDescription, renderOption, fieldKeys: keys } = selectorProps(defaults, fieldKeys);
  return {
    ...(transformDescription ? { transformDescription } : {}),
    ...(transformLabel ? { transformLabel } : {}),
    ...(renderOption ? { renderOption } : {}),
    fieldKeys: keys,
  } as SelectorFilterRendering<TFields, SelectorKeys<TKeys, TDefaultKeys>, TSource> &
    SelectorFieldKeysResult<TFields, TKeys, TSource, TDefaultKeys, TSort>;
}
