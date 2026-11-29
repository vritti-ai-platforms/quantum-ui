import { ClearableSelect, Select } from './Select';
import { SelectFilter } from './SelectFilter';
import {
  type ClearableSelectorProps,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorProps,
  selectorFilterProps,
  selectorProps,
} from './selector';
import type { SelectedOption, SelectorKeys } from './types';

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

const PLAIN_KEYS = 'currencyCode,paymentTermName' as const;
const PRICED_KEYS = 'currencyCode,itemPrice' as const;

const PLAIN: SelectorDefaults<SupplierFields, SupplierSource, typeof PLAIN_KEYS> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: PLAIN_KEYS },
  rendering: { transformDescription: (description, option) => option.additionals.paymentTermName ?? description },
};

const PRICED: SelectorDefaults<PricedSupplierFields, SupplierSource, typeof PRICED_KEYS> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', additionalKeys: PRICED_KEYS },
  rendering: { transformDescription: (description, option) => String(option.additionals.itemPrice ?? description) },
};

type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<SupplierFields, SupplierSource, TKeys, typeof PLAIN_KEYS, TClearable> & {
      mode?: 'plain';
      siteId?: string;
    })
  | (SelectorProps<PricedSupplierFields, SupplierSource, TKeys, typeof PRICED_KEYS, TClearable> & {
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
    <Select<SupplierFields, SelectorKeys<TKeys, typeof PLAIN_KEYS>, SupplierSource, TClearable>
      label="Supplier"
      {...selectorProps(PLAIN, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/suppliers"
      params={{ mode: 'plain', ...(siteId ? { siteId } : {}) }}
    />
  );
}

type SupplierFilterProps<TKeys extends string = never> = SelectorFilterProps<
  SupplierFields,
  SupplierSource,
  TKeys,
  typeof PLAIN_KEYS
>;

function SupplierFilter<TKeys extends string = never>({ fieldKeys, ...props }: SupplierFilterProps<TKeys>) {
  return (
    <SelectFilter<SupplierFields, SelectorKeys<TKeys, typeof PLAIN_KEYS>, SupplierSource>
      name="supplierId"
      label="Supplier"
      {...selectorFilterProps(PLAIN, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/suppliers"
      params={{ mode: 'plain' }}
    />
  );
}

type PlainOption = SelectedOption<SupplierFields, typeof PLAIN_KEYS>;

type ClearableSupplierSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = ClearableSelectorProps<SupplierFields, SupplierSource, TKeys, typeof PLAIN_KEYS, TClearable>;

function ClearableSupplierSelector<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: ClearableSupplierSelectorProps<TKeys, TClearable>) {
  return (
    <ClearableSelect<SupplierFields, SelectorKeys<TKeys, typeof PLAIN_KEYS>, SupplierSource, TClearable>
      label="Supplier"
      {...selectorProps(PLAIN, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/suppliers"
    />
  );
}

function pickSupplier(_option: PlainOption | null): void {
  expectType<
    Equals<NonNullable<typeof _option>['additionals'], Pick<SupplierFields, 'currencyCode' | 'paymentTermName'>>
  >(true);
}

declare const computedClearable: boolean;

export const usages = (
  <>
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
    <SupplierFilter fieldKeys={{ descriptionKey: 'code' }} />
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
    <ClearableSupplierSelector
      name="supplierId"
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption | null>>(true)}
    />
    <ClearableSupplierSelector
      name="supplierId"
      clearable={false}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption>>(true)}
    />
    <ClearableSupplierSelector
      name="supplierId"
      clearable={computedClearable}
      onOptionSelect={(_option) => expectType<Equals<typeof _option, PlainOption | null>>(true)}
    />
    {/* @ts-expect-error a computed clearable still needs renderOption with fieldKeys */}
    <SupplierSelector name="supplierId" clearable={computedClearable} fieldKeys={{ labelKey: 'code' }} />
  </>
);
