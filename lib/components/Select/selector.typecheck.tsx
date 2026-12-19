import { CurrencyFilter, CurrencySelector } from '../../selects/currency';
import { IconSelector } from '../../selects/icon';
import { ISOCountryFilter, ISOCountrySelector } from '../../selects/iso-country';
import { LocaleFilter, LocaleSelector } from '../../selects/locale';
import { TimezoneFilter, TimezoneSelector } from '../../selects/timezone';
import type { CurrencyCode } from '../../utils/currencyCode';
import { ContextBar, type ContextStateInstance } from '../ContextBar';
import { MultiSelect } from './components/MultiSelect/MultiSelect';
import { SingleSelect } from './components/SingleSelect/SingleSelect';
import { Select } from './Select';
import { SelectFilter } from './SelectFilter';
import { SelectOptionRow } from './SelectOptionRow';
import {
  type SelectorDefaults,
  type SelectorFilterComponent,
  type SelectorFilterProps,
  type SelectorProps,
  selectorFilterProps,
  selectorProps,
} from './selector';
import type {
  FilterResult,
  NoSelectFields,
  SelectedOption,
  SelectFieldKeys,
  SelectOption,
  SelectorKeys,
} from './types';

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
function expectType<T extends true>(_: T): void {}

interface SupplierFields {
  currencyCode: 'INR' | 'USD';
  paymentTermName: string | null;
  purchasingBlocked: boolean;
}

interface PricedSupplierFields extends SupplierFields {
  itemPrice: number | null;
  soldUomIds: string[];
}

type SupplierSource = 'id' | 'displayName' | 'code';

type SupplierSort = 'name' | 'newest';

const PLAIN_KEYS = 'currencyCode,paymentTermName' as const;
const PRICED_KEYS = 'currencyCode,itemPrice' as const;

const PLAIN: SelectorDefaults<SupplierFields, typeof PLAIN_KEYS, SupplierSource, SupplierSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: PLAIN_KEYS, orderByKey: 'name' },
  rendering: { transformDescription: (description, option) => option.additionals.paymentTermName ?? description },
};

const PRICED: SelectorDefaults<PricedSupplierFields, typeof PRICED_KEYS, SupplierSource> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: PRICED_KEYS },
  rendering: { transformDescription: (description, option) => String(option.additionals.itemPrice ?? description) },
};

export const UNSORTED: SelectorDefaults<SupplierFields, typeof PLAIN_KEYS, SupplierSource> = {
  // @ts-expect-error a selector with no sorts names no default orderByKey
  fieldKeys: { additionalKeys: PLAIN_KEYS, orderByKey: 'name' },
};

export const MISSORTED: SelectorDefaults<SupplierFields, typeof PLAIN_KEYS, SupplierSource, SupplierSort> = {
  // @ts-expect-error a default orderByKey is one of the selector's sorts
  fieldKeys: { additionalKeys: PLAIN_KEYS, orderByKey: 'oldest' },
};

expectType<
  Equals<SelectFieldKeys<SupplierFields, never, SupplierSource, SupplierSort>['orderByKey'], SupplierSort | undefined>
>(true);
expectType<Equals<SelectFieldKeys<SupplierFields>['orderByKey'], undefined>>(true);
expectType<Equals<SelectFieldKeys<SupplierFields>['orderDirection'], 'asc' | 'desc' | undefined>>(true);

type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<SupplierFields, TKeys, SupplierSource, typeof PLAIN_KEYS, TClearable, SupplierSort> & {
      mode?: 'plain';
      siteId?: string;
    })
  | (SelectorProps<PricedSupplierFields, TKeys, SupplierSource, typeof PRICED_KEYS, TClearable> & {
      mode: 'priced';
      siteId: string;
      pricedItemId: string;
    });

function SupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SupplierSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === 'priced') {
    const { mode, siteId, pricedItemId, fieldKeys, ...rest } = props;
    return (
      <Select<PricedSupplierFields, SelectorKeys<TKeys, typeof PRICED_KEYS>, SupplierSource, TClearable>
        label="Supplier"
        {...selectorProps(PRICED, fieldKeys)}
        {...rest}
        optionsEndpoint="select-api/suppliers"
        params={{ mode, siteId, pricedItemId }}
      />
    );
  }
  const { mode, siteId, fieldKeys, ...rest } = props;
  return (
    <Select<SupplierFields, SelectorKeys<TKeys, typeof PLAIN_KEYS>, SupplierSource, TClearable, SupplierSort>
      label="Supplier"
      {...selectorProps(PLAIN, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/suppliers"
      params={{ mode: 'plain', ...(siteId ? { siteId } : {}) }}
    />
  );
}

type SupplierFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  SupplierFields,
  TKeys,
  SupplierSource,
  typeof PLAIN_KEYS,
  TClearable,
  SupplierSort
>;

function SupplierFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: SupplierFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<SupplierFields, SelectorKeys<TKeys, typeof PLAIN_KEYS>, SupplierSource, TClearable, SupplierSort>
      name="supplierId"
      label="Supplier"
      {...selectorFilterProps(PLAIN, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/suppliers"
      params={{ mode: 'plain' }}
    />
  );
}
SupplierFilter.displayName = 'SupplierFilter';
SupplierFilter.defaultLabel = 'Supplier';
SupplierFilter.defaultName = 'supplierId';

const filterBindings: SelectorFilterComponent[] = [
  SupplierFilter,
  CurrencyFilter,
  ISOCountryFilter,
  LocaleFilter,
  TimezoneFilter,
];

type PlainOption = SelectedOption<SupplierFields, typeof PLAIN_KEYS>;

function pickSupplier(_option: PlainOption | null): void {
  expectType<
    Equals<NonNullable<typeof _option>['additionals'], Pick<SupplierFields, 'currencyCode' | 'paymentTermName'>>
  >(true);
}

const STATUSES: SelectOption[] = [];

function expectFilterResult(_result: FilterResult | null): void {}

declare const computedClearable: boolean;
declare const computedSelectFirst: boolean;
declare const contextState: ContextStateInstance;

export const usages = (
  <>
    {filterBindings.length}
    <SupplierSelector name="supplierId" onOptionSelect={(option) => option?.additionals.paymentTermName} />
    <SupplierSelector
      name="supplierId"
      mode="priced"
      siteId="s"
      pricedItemId="i"
      onOptionSelect={(option) => option?.additionals.itemPrice}
    />
    <SupplierSelector
      name="supplierId"
      mode="priced"
      siteId="s"
      pricedItemId="i"
      fieldKeys={{ labelKey: 'code', additionalKeys: 'soldUomIds' }}
      renderOption={({ option }) => option.additionals.soldUomIds.join(',')}
      onOptionSelect={(option) => {
        if (option) expectType<Equals<typeof option.additionals, { soldUomIds: string[] }>>(true);
      }}
    />
    {/* @ts-expect-error plain mode does not offer itemPrice */}
    <SupplierSelector name="supplierId" fieldKeys={{ additionalKeys: 'itemPrice' }} renderOption={() => null} />
    {/* @ts-expect-error email is not a source the select offers */}
    <SupplierSelector name="supplierId" fieldKeys={{ labelKey: 'email' }} renderOption={() => null} />
    {/* @ts-expect-error a usage passing its own field keys passes its own option row */}
    <SupplierSelector name="supplierId" fieldKeys={{ labelKey: 'code' }} />
    <SupplierSelector name="supplierId" fieldKeys={{ labelKey: 'code' }} renderOption={({ option }) => option.label} />
    {/* @ts-expect-error priced mode needs its inputs */}
    <SupplierSelector name="supplierId" mode="priced" />
    <SupplierSelector name="supplierId" onOptionSelect={pickSupplier} />
    <SupplierSelector
      name="supplierId"
      clearable={computedClearable}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption | null>>(true)}
    />
    <SupplierSelector
      name="supplierId"
      mode="priced"
      siteId="s"
      pricedItemId="i"
      clearable={computedClearable}
      fieldKeys={{ labelKey: 'code' }}
      renderOption={({ option }) => option.label}
    />
    <SupplierSelector
      name="supplierId"
      clearable={false}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption>>(true)}
    />
    <SupplierSelector
      name="supplierId"
      clearable
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption | null>>(true)}
    />
    {/* @ts-expect-error a computed clearable still needs renderOption with fieldKeys */}
    <SupplierSelector name="supplierId" clearable={computedClearable} fieldKeys={{ labelKey: 'code' }} />

    {/* A sort does not change what a row shows, so a sort-only fieldKeys keeps the selector's row */}
    <SupplierSelector name="supplierId" fieldKeys={{ orderByKey: 'newest', orderDirection: 'desc' }} />
    <SupplierSelector name="supplierId" fieldKeys={{ orderDirection: 'asc' }} />
    <SupplierSelector
      name="supplierId"
      clearable={computedClearable}
      fieldKeys={{ orderByKey: 'newest' }}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption | null>>(true)}
    />
    {/* @ts-expect-error oldest is not a sort the select offers */}
    <SupplierSelector name="supplierId" fieldKeys={{ orderByKey: 'oldest' }} />
    {/* @ts-expect-error oldest is not a sort the select offers, even with an option row */}
    <SupplierSelector name="supplierId" fieldKeys={{ orderByKey: 'oldest' }} renderOption={() => null} />
    {/* @ts-expect-error a sort beside another field key still passes its own option row */}
    <SupplierSelector name="supplierId" fieldKeys={{ orderByKey: 'name', labelKey: 'code' }} />
    <SupplierSelector
      name="supplierId"
      fieldKeys={{ orderByKey: 'name', labelKey: 'code' }}
      renderOption={({ option }) => option.label}
    />
    <SupplierSelector
      name="supplierId"
      mode="priced"
      siteId="s"
      pricedItemId="i"
      // @ts-expect-error priced mode declares no sorts
      fieldKeys={{ orderByKey: 'name' }}
      renderOption={() => null}
    />
    <Select name="supplierId" optionsEndpoint="select-api/suppliers" fieldKeys={{ orderDirection: 'desc' }} />
    {/* @ts-expect-error a select with no sorts takes no orderByKey */}
    <Select name="supplierId" optionsEndpoint="select-api/suppliers" fieldKeys={{ orderByKey: 'name' }} />
    <Select<SupplierFields, never, SupplierSource, false, SupplierSort>
      name="supplierId"
      optionsEndpoint="select-api/suppliers"
      fieldKeys={{ orderByKey: 'newest' }}
    />
    {/* @ts-expect-error a direction is asc or desc */}
    <Select name="supplierId" optionsEndpoint="select-api/suppliers" fieldKeys={{ orderDirection: 'up' }} />

    {/* @ts-expect-error a filter's own field keys come with its own option row */}
    <SupplierFilter fieldKeys={{ descriptionKey: 'code' }} />
    <SupplierFilter fieldKeys={{ descriptionKey: 'code' }} renderOption={(row) => <SelectOptionRow {...row} />} />
    <SupplierFilter
      multiple
      fieldKeys={{ descriptionKey: 'code' }}
      renderOption={(row) => <SelectOptionRow {...row} endAdornment={row.option.description} />}
    />
    <SupplierFilter
      multiple
      fieldKeys={{ additionalKeys: 'currencyCode' }}
      renderOption={({ option, selected }) => (selected ? option.additionals.currencyCode : option.label)}
    />
    <SupplierFilter
      fieldKeys={{ additionalKeys: 'currencyCode' }}
      // @ts-expect-error the row reads only the keys the usage asked for
      renderOption={({ option }) => option.additionals.paymentTermName}
    />
    <SupplierFilter renderOption={({ option }) => option.additionals.paymentTermName} />
    <SupplierFilter fieldKeys={{ orderByKey: 'newest', orderDirection: 'desc' }} />
    {/* @ts-expect-error oldest is not a sort the filter offers */}
    <SupplierFilter fieldKeys={{ orderByKey: 'oldest' }} />
    <SupplierFilter onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)} />
    <SupplierFilter clearable onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)} />
    {/* A non-clearable filter still sends null when the server no longer has its held value */}
    <SupplierFilter
      clearable={false}
      value="s1"
      onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)}
    />
    <SupplierFilter clearable={false} selectFirst />
    <SupplierFilter clearable={false} selectFirst={false} value="s1" />
    <SupplierFilter clearable={false} selectFirst={computedSelectFirst} value="s1" />
    <SupplierFilter selectFirst={computedSelectFirst} />
    {/* @ts-expect-error a non-clearable single filter holds a value: it is passed one or picks the first option */}
    <SupplierFilter clearable={false} />
    {/* @ts-expect-error a non-clearable single filter holds a value, which a maybe-picked first option does not promise */}
    <SupplierFilter clearable={false} selectFirst={computedSelectFirst} />
    <SupplierFilter multiple clearable={false} value={['s1', 's2']} />
    <SupplierFilter multiple clearable={false} />
    <SupplierFilter multiple clearable={computedClearable} />
    {/* @ts-expect-error a multi-select filter ignores selectFirst */}
    <SupplierFilter multiple selectFirst />
    <SupplierFilter
      clearable={computedClearable}
      onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)}
    />
    <SelectFilter
      name="status"
      options={STATUSES}
      clearable={computedClearable}
      onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)}
    />
    <SelectFilter name="status" options={STATUSES} clearable={false} selectFirst onChange={expectFilterResult} />
    {/* @ts-expect-error a non-clearable single filter holds a value: it is passed one or picks the first option */}
    <SelectFilter name="status" options={STATUSES} clearable={false} />
    <SelectFilter name="status" options={STATUSES} clearable={false} value="open" />
    <SelectFilter name="status" options={STATUSES} multiple clearable={false} />
    {/* @ts-expect-error a multi-select filter ignores selectFirst */}
    <SelectFilter name="status" options={STATUSES} multiple selectFirst />

    {/* A bound header injects each filter's value (and `clearable={false}` for a required field), so its filters are
        written without one */}
    <ContextBar state={contextState}>
      <SupplierFilter mode="context" />
      <SupplierFilter name="supplierIds" mode="context" multiple />
      <CurrencyFilter mode="context" clearable={false} selectFirst />
      <SelectFilter name="status" options={STATUSES} mode="context" clearable={computedClearable} />
    </ContextBar>
    <Select
      name="supplierId"
      optionsEndpoint="select-api/suppliers"
      header={
        <>
          <CurrencyFilter mode="context" />
          <LocaleFilter mode="context" multiple />
        </>
      }
    />
    <SelectFilter name="status" optionsEndpoint="select-api/statuses" fieldKeys={{ orderDirection: 'desc' }} />
    {/* @ts-expect-error a filter with no sorts takes no orderByKey */}
    <SelectFilter name="status" optionsEndpoint="select-api/statuses" fieldKeys={{ orderByKey: 'name' }} />

    <SingleSelect
      options={STATUSES}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption>>(true)}
    />
    <SingleSelect
      options={STATUSES}
      clearable={false}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption>>(true)}
    />
    <SingleSelect
      options={STATUSES}
      clearable
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption | null>>(true)}
    />
    <SingleSelect
      options={STATUSES}
      clearable={computedClearable}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption | null>>(true)}
    />
    <MultiSelect options={STATUSES} clearable={computedClearable} />

    <ISOCountrySelector
      name="countryCode"
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption>>(true)}
    />
    <ISOCountrySelector
      name="countryCode"
      clearable={computedClearable}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, SelectOption | null>>(true)}
    />
    <CurrencySelector name="currencyCode" excludeCodes={['INR']} clearable />
    <LocaleSelector name="locale" clearable={computedClearable} />
    <TimezoneSelector name="timezone" clearable={false} />
    {/* @ts-expect-error a static select owns its options */}
    <CurrencySelector name="currencyCode" options={[]} />
    {/* @ts-expect-error a static select has no endpoint */}
    <TimezoneSelector name="timezone" optionsEndpoint="select-api/timezones" />
    {/* @ts-expect-error a static select has no field keys */}
    <LocaleSelector name="locale" fieldKeys={{ labelKey: 'name' }} />
    <ISOCountryFilter mode="context" clearable={computedClearable} />
    <CurrencyFilter mode="context" clearable={false} selectFirst onChange={expectFilterResult} />
    <LocaleFilter multiple onChange={(_result) => expectType<Equals<typeof _result, FilterResult | null>>(true)} />
    <TimezoneFilter name="tz" clearable />
    {/* @ts-expect-error a static filter owns its options */}
    <ISOCountryFilter options={[]} />
    {/* @ts-expect-error a non-clearable single filter holds a value: it is passed one or picks the first option */}
    <TimezoneFilter clearable={false} />
    {/* @ts-expect-error a multi-select filter ignores selectFirst */}
    <LocaleFilter multiple selectFirst />
    <IconSelector kind="lucide" onChange={(_name) => expectType<Equals<typeof _name, string>>(true)} />
    <IconSelector
      kind="lucide"
      clearable={false}
      onChange={(_name) => expectType<Equals<typeof _name, string>>(true)}
    />
    <IconSelector kind="sf" clearable onChange={(_name) => expectType<Equals<typeof _name, string | null>>(true)} />
    <IconSelector
      kind="material"
      clearable={computedClearable}
      onChange={(_name) => expectType<Equals<typeof _name, string | null>>(true)}
    />
    <IconSelector kind="material" value={null} clearable />
    <ISOCountrySelector
      onOptionSelect={(_option, _currency) => {
        expectType<Equals<typeof _option, SelectedOption<NoSelectFields, never>>>(true);
        expectType<Equals<typeof _currency, CurrencyCode>>(true);
      }}
    />
    <ISOCountrySelector
      clearable
      onOptionSelect={(_option, _currency) => {
        expectType<Equals<typeof _option, SelectedOption<NoSelectFields, never> | null>>(true);
        expectType<Equals<typeof _currency, CurrencyCode | null>>(true);
      }}
    />
  </>
);
