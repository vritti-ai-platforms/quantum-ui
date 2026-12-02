import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countryCurrency } from './country-currency';
import { ISO_COUNTRIES } from './iso-countries';

describe('countryCurrency', () => {
  it('gives a country its default currency', () => {
    assert.equal(countryCurrency('IN'), 'INR');
    assert.equal(countryCurrency('OM'), 'OMR');
    assert.equal(countryCurrency('AE'), 'AED');
    assert.equal(countryCurrency('DE'), 'EUR');
    assert.equal(countryCurrency('GB'), 'GBP');
    assert.equal(countryCurrency('us'), 'USD');
  });

  // The country selector promises a currency with every pick, so no country it offers may lack one
  it('knows a currency for every country the selector offers', () => {
    assert.deepEqual(
      ISO_COUNTRIES.filter(({ code }) => countryCurrency(code) === null).map(({ code }) => code),
      [],
    );
  });

  it('is null for a country it does not know', () => {
    assert.equal(countryCurrency('XX'), null);
  });
});
