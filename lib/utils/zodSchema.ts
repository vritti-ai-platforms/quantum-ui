import type { z } from 'zod';

// Where a resolver built by zodResolver keeps its schema, so a Form can read which of its fields are required
export const RESOLVER_SCHEMA = Symbol.for('vritti.zodResolver.schema');

// The schema a zodResolver-built resolver validates with, or undefined for any other resolver
export function schemaOfResolver(resolver: unknown): z.ZodType | undefined {
  if (typeof resolver !== 'function' || !(RESOLVER_SCHEMA in resolver)) return undefined;
  return (resolver as unknown as Record<symbol, z.ZodType>)[RESOLVER_SCHEMA];
}

type SchemaDef = {
  type: string;
  shape?: Record<string, z.ZodType>;
  element?: z.ZodType;
  innerType?: z.ZodType;
  in?: z.ZodType;
  left?: z.ZodType;
  right?: z.ZodType;
  options?: z.ZodType[];
  discriminator?: string;
  values?: unknown[];
};

const defOf = (schema: z.ZodType): SchemaDef => (schema as unknown as { _zod: { def: SchemaDef } })._zod.def;

// A schema with its wrappers (optional, nullable, defaults, pipes and transforms) looked through
function unwrapped(schema: z.ZodType): z.ZodType {
  const def = defOf(schema);
  const inner = def.innerType ?? def.in;
  return inner && def.type !== 'object' && def.type !== 'array' ? unwrapped(inner) : schema;
}

// The options of a discriminated union the form's value picks: the one whose discriminator literal holds the value's,
// else every option
function pickedOptions(def: SchemaDef, value: unknown): z.ZodType[] {
  const options = def.options ?? [];
  if (!def.discriminator || value === null || typeof value !== 'object') return options;
  const chosen = (value as Record<string, unknown>)[def.discriminator];
  const matching = options.filter((option) => {
    const field = defOf(unwrapped(option)).shape?.[def.discriminator ?? ''];
    return field ? (defOf(unwrapped(field)).values ?? []).includes(chosen) : false;
  });
  return matching.length > 0 ? matching : options;
}

// Every schema a field path can land on: an object's key, an array's element for a numeric step, both sides of an
// intersection, and the option of a union the form's current value picks (every option when it picks none)
function fieldSchemas(schema: z.ZodType, steps: string[], value: unknown): z.ZodType[] {
  if (steps.length === 0) return [schema];
  const [step, ...rest] = steps;
  const def = defOf(schema);
  const at = value !== null && typeof value === 'object' ? (value as Record<string, unknown>)[step] : undefined;
  switch (def.type) {
    case 'object': {
      const child = def.shape?.[step];
      return child ? fieldSchemas(child, rest, at) : [];
    }
    case 'array':
      return /^\d+$/.test(step) && def.element ? fieldSchemas(def.element, rest, at) : [];
    case 'intersection':
      return [def.left, def.right].flatMap((side) => (side ? fieldSchemas(side, steps, value) : []));
    case 'union':
      return pickedOptions(def, value).flatMap((option) => fieldSchemas(option, steps, value));
    default: {
      const inner = def.innerType ?? def.in;
      return inner ? fieldSchemas(inner, steps, value) : [];
    }
  }
}

// Whether a field's own schema demands a value: it rejects every empty value (none, null, '' and []); a switch or
// checkbox (its schema takes false) always holds a value and never does
function demandsValue(field: z.ZodType): boolean {
  if (field.safeParse(false).success) return false;
  return [undefined, null, '', []].every((empty) => !field.safeParse(empty).success);
}

// Whether a form field must be filled, by the form's schema and, for a union, the option its current values pick: every
// schema the path can land on demands a value. Paths are react-hook-form names ('lines.0.qty'); a path the schema does
// not describe is not required
export function isRequiredField(schema: z.ZodType, name: string, values?: unknown): boolean {
  const fields = fieldSchemas(schema, name.split('.'), values);
  return fields.length > 0 && fields.every(demandsValue);
}
