import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type SelectorDefaults, selectorFilterProps, selectorProps } from './selector';

interface SupplierFields {
  currencyCode: string;
  paymentTermName: string | null;
}

const KEYS = 'currencyCode,paymentTermName' as const;

const transformDescription = (description: string) => description.toUpperCase();
const renderOption = () => null;

const DEFAULTS: SelectorDefaults<SupplierFields, typeof KEYS, 'id' | 'name' | 'code', 'name' | 'newest'> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', additionalKeys: KEYS, orderByKey: 'name' },
  rendering: { transformDescription, renderOption },
};

describe('selectorProps', () => {
  it('keeps the default rendering when the usage passes no field keys', () => {
    const props = selectorProps(DEFAULTS, undefined);
    assert.equal(props.renderOption, renderOption);
    assert.equal(props.transformDescription, transformDescription);
    assert.deepEqual(props.fieldKeys, DEFAULTS.fieldKeys);
  });

  it('keeps the default rendering when the usage only sorts', () => {
    const props = selectorProps(DEFAULTS, { orderByKey: 'newest', orderDirection: 'desc' });
    assert.equal(props.renderOption, renderOption);
    assert.deepEqual(props.fieldKeys, { ...DEFAULTS.fieldKeys, orderByKey: 'newest', orderDirection: 'desc' });
  });

  it('drops the default rendering for any other field key, even one leaving the additionals alone', () => {
    const props = selectorProps(DEFAULTS, { labelKey: 'code', orderByKey: 'newest' });
    assert.equal(props.renderOption, undefined);
    assert.equal(props.transformDescription, undefined);
    assert.deepEqual(props.fieldKeys, { ...DEFAULTS.fieldKeys, labelKey: 'code', orderByKey: 'newest' });
  });
});

describe('selectorFilterProps', () => {
  it('keeps the default transforms for no field keys or a sort only', () => {
    assert.equal(selectorFilterProps(DEFAULTS, undefined).transformDescription, transformDescription);
    assert.equal(selectorFilterProps(DEFAULTS, { orderDirection: 'asc' }).transformDescription, transformDescription);
  });

  it('drops the default transforms for any other field key', () => {
    const props = selectorFilterProps(DEFAULTS, { descriptionKey: 'code' });
    assert.equal(props.transformDescription, undefined);
    assert.equal('renderOption' in props, false);
  });
});
