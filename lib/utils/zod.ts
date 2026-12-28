import { zodResolver as baseZodResolver } from '@hookform/resolvers/zod';
import { type Address, type AddressInput, checkAddress, isAddressEmpty } from '@vritti/country-rules/address';
import { isValidPhoneNumber } from 'react-phone-number-input';
import { z } from 'zod';
import { type CurrencyCode, isCurrencyCode } from './currencyCode';
import Decimal from './decimal';
import { pluralize } from './pluralize';
import { isRequiredField, RESOLVER_SCHEMA, schemaOfResolver } from './zodSchema';

// Re-export zod + the @hookform/resolvers/zod adapter so apps consume one bundled, version-locked copy.
export * from 'zod';

// @hookform/resolvers' zodResolver that also keeps the schema it validates with, for the Form to mark required fields
export const zodResolver = ((...args: Parameters<typeof baseZodResolver>) =>
  Object.assign(baseZodResolver(...args), { [RESOLVER_SCHEMA]: args[0] })) as unknown as typeof baseZodResolver;

export { isRequiredField, schemaOfResolver };

export interface NumericFieldOptions {
  required?: string;
  nullable?: boolean;
  integer?: boolean;
  integerMessage?: string;
  // The most decimals the value may have; 0 takes whole numbers only
  decimals?: number;
  nonZero?: boolean;
  nonZeroMessage?: string;
  positive?: boolean;
  positiveMessage?: string;
  min?: number;
  // The value must be above `min` rather than at least it
  minExclusive?: boolean;
  minMessage?: string;
  max?: number;
  maxMessage?: string;
}

// Says how many decimals a number may have
export function decimalsMessage(decimals: number): string {
  return decimals ? `At most ${pluralize('decimal', decimals, true)}` : 'Must be a whole number';
}

// Whether a number has no more decimals than allowed
export function fitsDecimals(value: number, decimals: number): boolean {
  return new Decimal(value).decimalPlaces() <= decimals;
}

// NaN-aware numeric field builder; overloads narrow the output type by `nullable`. An empty field — undefined (a
// cleared input, or a default left out) or NaN — reads as the `required` message, or as null where nullable, never as
// zod's raw type error.
export function zodNumericField(
  options?: Omit<NumericFieldOptions, 'nullable'> & { nullable?: false },
): z.ZodType<number, number>;
export function zodNumericField(
  options: Omit<NumericFieldOptions, 'nullable'> & { nullable: true },
): z.ZodType<number | null, number | null>;
export function zodNumericField(
  options: NumericFieldOptions = {},
): z.ZodType<number, number> | z.ZodType<number | null, number | null> {
  const {
    required = 'Required',
    nullable = false,
    integer = false,
    integerMessage = 'Must be a whole number',
    decimals,
    nonZero = false,
    nonZeroMessage = 'Must not be zero',
    positive = false,
    positiveMessage = 'Must be greater than 0',
    min,
    minExclusive = false,
    minMessage,
    max,
    maxMessage,
  } = options;
  const wholeOnly = integer || decimals === 0;
  const underMin = (v: number) => min != null && (minExclusive ? v <= min : v < min);
  const minFallback = minExclusive ? `Must be more than ${min}` : `Must be at least ${min}`;

  if (nullable) {
    // undefined is taken as empty at runtime; the declared input stays number | null so forms typed that way still fit
    const field = z
      .union([z.number(), z.nan(), z.null(), z.undefined()])
      .transform((v) => (v == null || Number.isNaN(v) ? null : v))
      .pipe(
        z
          .number()
          .nullable()
          .superRefine((v, ctx) => {
            if (v === null) return;
            if (wholeOnly && !Number.isInteger(v)) {
              ctx.addIssue({ code: 'custom', message: integerMessage });
            } else if (decimals !== undefined && !fitsDecimals(v, decimals)) {
              ctx.addIssue({ code: 'custom', message: decimalsMessage(decimals) });
            } else if (nonZero && v === 0) {
              ctx.addIssue({ code: 'custom', message: nonZeroMessage });
            } else if (positive && v <= 0) {
              ctx.addIssue({ code: 'custom', message: positiveMessage });
            } else if (underMin(v)) {
              ctx.addIssue({ code: 'custom', message: minMessage ?? minFallback });
            } else if (max != null && v > max) {
              ctx.addIssue({ code: 'custom', message: maxMessage ?? `Must be at most ${max}` });
            }
          }),
      );
    return field as unknown as z.ZodType<number | null, number | null>;
  }

  return z.number({ error: required }).superRefine((v, ctx) => {
    if (wholeOnly && !Number.isInteger(v)) {
      ctx.addIssue({ code: 'custom', message: integerMessage });
    } else if (decimals !== undefined && !fitsDecimals(v, decimals)) {
      ctx.addIssue({ code: 'custom', message: decimalsMessage(decimals) });
    } else if (nonZero && v === 0) {
      ctx.addIssue({ code: 'custom', message: nonZeroMessage });
    } else if (positive && v <= 0) {
      ctx.addIssue({ code: 'custom', message: positiveMessage });
    } else if (underMin(v)) {
      ctx.addIssue({ code: 'custom', message: minMessage ?? minFallback });
    } else if (max != null && v > max) {
      ctx.addIssue({ code: 'custom', message: maxMessage ?? `Must be at most ${max}` });
    }
  });
}

export interface CurrencyFieldOptions {
  required?: string;
  optional?: boolean;
  positive?: boolean;
  positiveMessage?: string;
}

// A currency the platform supports, typed as CurrencyCode
export function zodCurrencyCode(message = 'Currency is required') {
  return z.custom<CurrencyCode>((value) => isCurrencyCode(value), { message });
}

// CurrencyField returns undefined when untouched and { currency, value } once used; optional:true accepts an empty amount
export function zodCurrencyField(options: CurrencyFieldOptions = {}) {
  const {
    required = 'Required',
    optional = false,
    positive = true,
    positiveMessage = 'Must be greater than 0',
  } = options;

  return z
    .union([z.object({ currency: zodCurrencyCode(), value: z.string() }), z.undefined()])
    .superRefine((v, ctx) => {
      if (!v?.value) {
        if (!optional) ctx.addIssue({ code: 'custom', message: required });
      } else if (positive && Number(v.value) <= 0) {
        ctx.addIssue({ code: 'custom', message: positiveMessage });
      }
    });
}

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

export interface PhoneFieldOptions {
  required?: string;
  optional?: boolean;
}

// PhoneField returns an E.164 string when filled or undefined when empty; optional:true skips the required check.
export function zodPhoneField(options?: { required?: string; optional?: false }): z.ZodType<string, string>;
export function zodPhoneField(options: {
  required?: string;
  optional: true;
}): z.ZodType<string | undefined, string | undefined>;
export function zodPhoneField(
  options: PhoneFieldOptions = {},
): z.ZodType<string, string> | z.ZodType<string | undefined, string | undefined> {
  const { required = 'Required', optional = false } = options;

  if (optional) {
    return z.union([z.string(), z.undefined()]).superRefine((v, ctx) => {
      if (v && !isValidPhoneNumber(v)) {
        ctx.addIssue({ code: 'custom', message: 'Invalid phone number' });
      }
    });
  }

  return z.string({ error: required }).refine((v) => isValidPhoneNumber(v), 'Invalid phone number');
}

// Canonical entity "code" format — keep in sync with @vritti/api-sdk/decorators (code-pattern.ts).
const CODE_SEGMENT = '[a-z0-9][a-z0-9-]*';
export const CODE_PATTERN = new RegExp(`^${CODE_SEGMENT}$`);
export const DOTTED_CODE_PATTERN = new RegExp(`^${CODE_SEGMENT}(\\.${CODE_SEGMENT})*$`);

export interface CodeFieldOptions {
  dotted?: boolean;
  max?: number;
  required?: string;
  message?: string;
}

// A lowercase-kebab code field; { dotted: true } allows dot-separated segments (permission codes).
// `message` overrides the default format error (e.g. 'Enter a valid SKU').
export function zodCodeField(options: CodeFieldOptions = {}) {
  const { dotted = false, max, required = 'Code is required', message } = options;
  const pattern = dotted ? DOTTED_CODE_PATTERN : CODE_PATTERN;
  const defaultMessage = dotted ? 'Lowercase words separated by dots' : 'Lowercase letters, numbers, and hyphens only';
  const schema = z
    .string()
    .min(1, required)
    .regex(pattern, message ?? defaultMessage);
  return max != null ? schema.max(max, `Code must be ${max} characters or less`) : schema;
}

export interface CodeArrayFieldOptions extends CodeFieldOptions {
  min?: number;
  minMessage?: string;
}

// A list of codes for a <TokenInput>, where each entry is stored verbatim as a code. Offending
// entries are named in one message on the array itself, since a token list has nowhere to show a
// per-item error.
export function zodCodeArrayField(options: CodeArrayFieldOptions = {}) {
  const { dotted = false, max, min = 1, minMessage = 'Add at least one value', message } = options;
  const pattern = dotted ? DOTTED_CODE_PATTERN : CODE_PATTERN;
  const hint = dotted ? 'Use lowercase words separated by dots.' : 'Use lowercase letters, numbers, and hyphens.';
  const item = z.string().min(1);
  return z
    .array(max != null ? item.max(max, `A value must be ${max} characters or less`) : item)
    .min(min, minMessage)
    .superRefine((values, ctx) => {
      const invalid = values.filter((value) => !pattern.test(value));
      if (invalid.length > 0) {
        ctx.addIssue({ code: 'custom', message: message ?? `Not valid codes: ${invalid.join(', ')}. ${hint}` });
      }
    });
}

export interface FileFieldOptions {
  maxSizeMb?: number;
  accept?: string[];
  optional?: boolean;
  required?: string;
  message?: string;
}

// A File upload field for <UploadFile>; accept takes MIME types and is checked against the file's own type
export function zodFileField(options?: FileFieldOptions & { optional?: false }): z.ZodType<File, File>;
export function zodFileField(
  options: FileFieldOptions & { optional: true },
): z.ZodType<File | undefined, File | undefined>;
export function zodFileField(
  options: FileFieldOptions = {},
): z.ZodType<File, File> | z.ZodType<File | undefined, File | undefined> {
  const { maxSizeMb, accept, optional = false, required = 'A file is required', message } = options;
  const limit = maxSizeMb == null ? null : maxSizeMb * 1024 * 1024;
  const allowed = accept?.length ? new Set(accept) : null;
  const label = accept?.map((type) => type.split('/').pop()?.toUpperCase() ?? type).join(', ');

  const schema = z
    .instanceof(File, { message: required })
    .refine((file) => limit == null || file.size <= limit, message ?? `File must be under ${maxSizeMb}MB`)
    .refine((file) => allowed == null || allowed.has(file.type), message ?? `File must be ${label}`);

  return optional ? schema.optional() : schema;
}
