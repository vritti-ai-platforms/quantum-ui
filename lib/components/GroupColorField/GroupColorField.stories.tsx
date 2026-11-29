import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import type { GroupColorKey } from '../../utils/colors';
import { GroupColorField } from './GroupColorField';

const meta: Meta<typeof GroupColorField> = {
  title: 'Components/GroupColorField',
  component: GroupColorField,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const Controlled = (args: React.ComponentProps<typeof GroupColorField>) => {
  const [value, setValue] = useState<GroupColorKey | null>(args.value ?? null);
  return <GroupColorField {...args} value={value} onChange={setValue} />;
};

export const Default: Story = { render: (args) => <Controlled {...args} /> };

export const Selected: Story = { args: { value: 'violet' }, render: (args) => <Controlled {...args} /> };

export const WithError: Story = { args: { error: 'Pick a color' }, render: (args) => <Controlled {...args} /> };

export const Disabled: Story = { args: { value: 'teal', disabled: true }, render: (args) => <Controlled {...args} /> };
