import { zodResolver } from '@hookform/resolvers/zod';
import type { Meta, StoryObj } from '@storybook/react';
import type { AddressInput } from '@vritti/country-rules/address';
import React from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '../Button';
import { Form } from '../Form';
import { TextField } from '../TextField';
import { AddressField } from './AddressField';
import { zodAddressField } from './zodAddressField';

const meta: Meta<typeof AddressField> = {
  title: 'Components/AddressField',
  component: AddressField,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

// A free-standing field: pick a country and the parts, names and region list follow it
export const Standalone: Story = {
  render: () => {
    const [value, setValue] = React.useState<AddressInput>({ countryCode: 'IN' });
    return (
      <div className="w-xl space-y-4">
        <AddressField label="Address" value={value} onChange={setValue} />
        <pre className="rounded-md bg-muted p-3 text-xs">{JSON.stringify(value, null, 2)}</pre>
      </div>
    );
  },
};

const siteSchema = z.object({
  name: z.string({ error: 'Name is required' }).min(1, 'Name is required'),
  address: zodAddressField(),
});

// In a Form: each part's message shows on that part, and the submitted address comes back tidied
export const InForm: Story = {
  render: () => {
    const form = useForm<z.input<typeof siteSchema>, unknown, z.output<typeof siteSchema>>({
      resolver: zodResolver(siteSchema),
      defaultValues: { name: '', address: { countryCode: 'US' } },
    });
    const [submitted, setSubmitted] = React.useState<z.output<typeof siteSchema>>();

    return (
      <div className="w-xl space-y-4">
        <Form form={form} onSubmit={setSubmitted} className="space-y-4">
          <TextField name="name" label="Site name" />
          <AddressField name="address" label="Address" />
          <Button type="submit">Save</Button>
        </Form>
        {submitted && <pre className="rounded-md bg-muted p-3 text-xs">{JSON.stringify(submitted, null, 2)}</pre>}
      </div>
    );
  },
};

const ukSchema = z.object({ address: zodAddressField({ countryCode: 'GB', optional: true }) });

// A fixed country hides the picker; an optional address may be left empty
export const FixedCountry: Story = {
  render: () => {
    const form = useForm<z.input<typeof ukSchema>, unknown, z.output<typeof ukSchema>>({
      resolver: zodResolver(ukSchema),
    });
    return (
      <div className="w-xl">
        <Form form={form} onSubmit={(data) => console.log(data)} className="space-y-4">
          <AddressField name="address" label="Delivery address" countryCode="GB" />
          <Button type="submit">Save</Button>
        </Form>
      </div>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <div className="w-xl">
      <AddressField
        label="Address"
        value={{ countryCode: 'AE', line1: 'Office 402, Bay Square', region: 'Dubai' }}
        disabled
        disabledTip="The address is set by the legal entity"
      />
    </div>
  ),
};
