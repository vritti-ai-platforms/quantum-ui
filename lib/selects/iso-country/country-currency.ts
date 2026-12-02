import countryToCurrency from 'country-to-currency';
import { type CurrencyCode, isCurrencyCode } from '../../utils/currencyCode';

const COUNTRY_CURRENCIES = new Map<string, string>(Object.entries(countryToCurrency));

// The ISO 4217 currency a country uses by default (India → INR, Oman → OMR, Germany → EUR); null when it has none we know
export function countryCurrency(countryCode: string): CurrencyCode | null {
  const code = COUNTRY_CURRENCIES.get(countryCode.toUpperCase());
  return code && isCurrencyCode(code) ? code : null;
}
