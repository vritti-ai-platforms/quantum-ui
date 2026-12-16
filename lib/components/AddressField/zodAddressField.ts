import { type Address, type AddressInput, checkAddress, isAddressEmpty } from '@vritti/country-rules/address';
import { z } from 'zod';

export interface AddressFieldOptions {
  // The country every address is in, matching AddressField's `countryCode`; without it the address names its own
  countryCode?: string;
  // An address left empty (nothing but the country) is no address
  optional?: boolean;
}

const ADDRESS_INPUT = z
  .object({
    countryCode: z.string(),
    line1: z.string(),
    line2: z.string(),
    dependentLocality: z.string(),
    city: z.string(),
    region: z.string(),
    postalCode: z.string(),
  })
  .partial()
  .optional();

// An AddressField value checked against its country's rules (required parts, postal code format and region, region
// list), each message on its part; the output is the tidied Address. Overloads narrow the output by `optional`
export function zodAddressField(
  options?: AddressFieldOptions & { optional?: false },
): z.ZodType<Address, AddressInput | undefined>;
export function zodAddressField(
  options: AddressFieldOptions & { optional: true },
): z.ZodType<Address | undefined, AddressInput | undefined>;
export function zodAddressField(
  options: AddressFieldOptions = {},
): z.ZodType<Address, AddressInput | undefined> | z.ZodType<Address | undefined, AddressInput | undefined> {
  const { countryCode, optional = false } = options;

  // The tidied address, or each issue on its part
  const toAddress = (input: AddressInput | undefined, ctx: z.core.$RefinementCtx<unknown>) => {
    const check = checkAddress({ ...input, countryCode: countryCode ?? input?.countryCode });
    if (check.valid) return check.address;
    for (const issue of check.issues) {
      ctx.addIssue({ code: 'custom', path: [issue.part], message: issue.message });
    }
    return z.NEVER;
  };

  if (optional) {
    return ADDRESS_INPUT.transform((input, ctx) => (isAddressEmpty(input) ? undefined : toAddress(input, ctx)));
  }
  return ADDRESS_INPUT.transform(toAddress);
}
