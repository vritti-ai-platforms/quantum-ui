import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { SegmentedControl } from './SegmentedControl';

const meta: Meta<typeof SegmentedControl> = {
  title: 'Components/SegmentedControl',
  component: SegmentedControl,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof SegmentedControl>;

// A density switch, as the activity feed uses
function DensityDemo() {
  const [value, setValue] = useState<'compact' | 'detailed'>('detailed');
  return (
    <SegmentedControl
      aria-label="Detail"
      value={value}
      onChange={setValue}
      options={[
        { value: 'compact', label: 'Compact' },
        { value: 'detailed', label: 'Detailed' },
      ]}
    />
  );
}

export const Default: Story = { render: () => <DensityDemo /> };
