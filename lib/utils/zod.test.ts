import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRequiredField, schemaOfResolver, z, zodNumericField, zodResolver } from './zod';

const schema = z.object({
  supplierId: z.uuid('Supplier is required'),
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required'),
  notes: z.string(),
  orderDate: z.string().nullish(),
  quantity: zodNumericField({ required: 'Quantity is required' }),
  price: zodNumericField({ nullable: true }),
  hasScheme: z.boolean(),
  tags: z.array(z.string()),
  sites: z.array(z.string()).min(1),
  currency: z.string().default('INR'),
  lines: z.array(z.object({ itemId: z.uuid(), note: z.string().optional() })),
  address: z.object({ line1: z.string().min(1), line2: z.string().optional() }),
});

describe('isRequiredField', () => {
  it('marks fields whose schema rejects every empty value', () => {
    assert.equal(isRequiredField(schema, 'supplierId'), true);
    assert.equal(isRequiredField(schema, 'name'), true);
    assert.equal(isRequiredField(schema, 'quantity'), true);
    assert.equal(isRequiredField(schema, 'sites'), true);
  });

  it('leaves optional, nullish, defaulted, free-text and boolean fields unmarked', () => {
    assert.equal(isRequiredField(schema, 'notes'), false);
    assert.equal(isRequiredField(schema, 'orderDate'), false);
    assert.equal(isRequiredField(schema, 'price'), false);
    assert.equal(isRequiredField(schema, 'hasScheme'), false);
    assert.equal(isRequiredField(schema, 'tags'), false);
    assert.equal(isRequiredField(schema, 'currency'), false);
  });

  it('follows nested and array paths, and leaves paths the schema lacks unmarked', () => {
    assert.equal(isRequiredField(schema, 'lines.0.itemId'), true);
    assert.equal(isRequiredField(schema, 'lines.3.note'), false);
    assert.equal(isRequiredField(schema, 'address.line1'), true);
    assert.equal(isRequiredField(schema, 'address.line2'), false);
    assert.equal(isRequiredField(schema, 'unknown'), false);
  });

  it('sees through a refined schema', () => {
    const refined = schema.superRefine(() => undefined);
    assert.equal(isRequiredField(refined, 'supplierId'), true);
  });
});

describe('isRequiredField with unions', () => {
  const method = z.discriminatedUnion('method', [
    z.object({ method: z.literal('MANUAL'), level: z.number().optional() }).transform(({ method }) => ({ method })),
    z.object({ method: z.literal('REORDER_POINT'), level: z.number() }),
  ]);
  const withSite = z.object({ siteId: z.uuid() }).and(method);

  it('follows the option the current values pick, every option when none is picked', () => {
    assert.equal(isRequiredField(method, 'level', { method: 'REORDER_POINT' }), true);
    assert.equal(isRequiredField(method, 'level', { method: 'MANUAL' }), false);
    assert.equal(isRequiredField(method, 'level'), false);
  });

  it('looks through both sides of an intersection', () => {
    assert.equal(isRequiredField(withSite, 'siteId'), true);
    assert.equal(isRequiredField(withSite, 'level', { method: 'REORDER_POINT' }), true);
  });
});

describe('zodResolver', () => {
  it('keeps the schema it validates with', () => {
    assert.equal(schemaOfResolver(zodResolver(schema)), schema);
    assert.equal(
      schemaOfResolver(() => ({ values: {}, errors: {} })),
      undefined,
    );
  });
});
