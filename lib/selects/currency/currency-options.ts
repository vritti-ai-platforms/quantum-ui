import { type CurrencyCode, isCurrencyCode } from '../../utils/currencyCode';
import { CURRENCIES } from './currencies';

// The currencies a picker offers: kept to `includeCodes` when given, without `excludeCodes`
export function currencyOptions(includeCodes?: readonly CurrencyCode[], excludeCodes?: readonly CurrencyCode[]) {
  return CURRENCIES.filter(
    (currency) =>
      isCurrencyCode(currency.value) &&
      (!includeCodes || includeCodes.includes(currency.value)) &&
      !excludeCodes?.includes(currency.value),
  );
}

// "INR - Indian Rupee" → "Indian Rupee"; the code is already the headline wherever this is shown
export function currencyName(code: CurrencyCode): string {
  const option = CURRENCIES.find((entry) => entry.value === code);
  return option ? String(option.label).replace(`${code} - `, '') : code;
}
