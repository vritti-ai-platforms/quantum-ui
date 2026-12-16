import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { zodAddressField } from './zodAddressField';

function messagesOf(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return result.error?.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) ?? [];
}

describe('zodAddressField', () => {
  it('outputs the tidied address', () => {
    const result = zodAddressField().safeParse({
      countryCode: 'IN',
      line1: 'Plot 12',
      line2: '',
      city: 'Hyderabad',
      region: 'TS',
      postalCode: '500081',
    });
    assert.deepEqual(result.data, {
      countryCode: 'IN',
      line1: 'Plot 12',
      city: 'Hyderabad',
      region: 'Telangana',
      postalCode: '500081',
    });
  });

  it('puts each message on its part', () => {
    const result = zodAddressField().safeParse({ countryCode: 'IN', line1: 'Plot 12', city: 'Hyderabad' });
    assert.deepEqual(messagesOf(result), ['region: State is required', 'postalCode: PIN code is required']);
  });

  it('takes the fixed country when the value has none', () => {
    const schema = zodAddressField({ countryCode: 'DE' });
    assert.deepEqual(messagesOf(schema.safeParse(undefined)), [
      'line1: Address line 1 is required',
      'city: City is required',
      'postalCode: Postal code is required',
    ]);
    assert.equal(
      schema.safeParse({ line1: 'Unter den Linden 1', city: 'Berlin', postalCode: '10117' }).data?.countryCode,
      'DE',
    );
  });

  it('asks for the country when the address names none', () => {
    assert.deepEqual(messagesOf(zodAddressField().safeParse({ line1: 'x' })), ['countryCode: Country is required']);
  });

  it('reads an empty optional address as no address, and checks a started one', () => {
    const schema = zodAddressField({ optional: true });
    assert.deepEqual(schema.safeParse(undefined), { success: true, data: undefined });
    assert.deepEqual(schema.safeParse({ countryCode: 'AE', line1: ' ' }), { success: true, data: undefined });
    assert.deepEqual(messagesOf(schema.safeParse({ countryCode: 'AE', line1: 'Office 4' })), [
      'region: Emirate is required',
    ]);
  });
});
