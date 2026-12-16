import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatAddress, formatAddressRows } from './format';

const hyderabad = {
  countryCode: 'IN',
  line1: 'Plot 12, Road 3',
  line2: 'Banjara Hills',
  city: 'Hyderabad',
  region: 'Telangana',
  postalCode: '500034',
};

describe('formatAddress', () => {
  it('lays the address out as its country writes it, then names the country', () => {
    assert.equal(
      formatAddress(hyderabad, { localeTag: 'en-IN' }).primary,
      'Plot 12, Road 3\nBanjara Hills\nHyderabad 500034\nTelangana\nIndia',
    );
  });

  it('joins the lines with commas on one line', () => {
    assert.equal(
      formatAddress(
        { countryCode: 'US', line1: '1 Infinite Loop', city: 'Cupertino', region: 'CA', postalCode: '95014' },
        { localeTag: 'en-US', singleLine: true },
      ).primary,
      '1 Infinite Loop, Cupertino, CA 95014, United States',
    );
  });

  it("names the country in the reader's language", () => {
    assert.equal(
      formatAddress(
        { countryCode: 'DE', line1: 'Unter den Linden 1', city: 'Berlin', postalCode: '10115' },
        {
          localeTag: 'de-DE',
          singleLine: true,
        },
      ).primary,
      'Unter den Linden 1, 10115 Berlin, Deutschland',
    );
  });

  it('shows a dash when there is no address', () => {
    assert.equal(formatAddress(null, { localeTag: 'en-US' }).primary, '—');
  });
});

describe('formatAddressRows', () => {
  it('keeps the street lines apart and runs the locality rows next to each other into one', () => {
    assert.deepEqual(formatAddressRows(hyderabad, { localeTag: 'en-IN' }), {
      rows: [
        { kind: 'street', text: 'Plot 12, Road 3' },
        { kind: 'street', text: 'Banjara Hills' },
        { kind: 'locality', text: 'Hyderabad 500034, Telangana' },
      ],
      country: 'India',
      text: 'Plot 12, Road 3\nBanjara Hills\nHyderabad 500034\nTelangana\nIndia',
    });
  });

  it('splits a row the country shares between the street and a locality part', () => {
    const { rows } = formatAddressRows(
      { countryCode: 'JP', line1: '1-1 Chiyoda', region: 'Tokyo', postalCode: '100-0001' },
      { localeTag: 'en-US' },
    );
    assert.deepEqual(rows, [
      { kind: 'street', text: '1-1 Chiyoda' },
      { kind: 'locality', text: 'Tokyo, 100-0001' },
    ]);
  });

  it('keeps the country’s own separators inside a locality row', () => {
    const { rows } = formatAddressRows(
      {
        countryCode: 'US',
        line1: '1 Infinite Loop',
        line2: 'Bldg 2',
        city: 'Cupertino',
        region: 'CA',
        postalCode: '95014',
      },
      { localeTag: 'en-US' },
    );
    assert.deepEqual(rows, [
      { kind: 'street', text: '1 Infinite Loop' },
      { kind: 'street', text: 'Bldg 2' },
      { kind: 'locality', text: 'Cupertino, CA 95014' },
    ]);
  });

  it('names the country in the reader’s language', () => {
    const { country } = formatAddressRows(
      { countryCode: 'DE', line1: 'Unter den Linden 1', city: 'Berlin', postalCode: '10115' },
      { localeTag: 'de-DE' },
    );
    assert.equal(country, 'Deutschland');
  });
});
