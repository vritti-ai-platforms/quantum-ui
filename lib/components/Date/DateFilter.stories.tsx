import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { FilterCondition } from '../../types/conditions';
import { DateFilter } from './DateFilter';

const meta: Meta<typeof DateFilter> = {
  title: 'Components/DateFilter',
  component: DateFilter,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof DateFilter>;

// Shows a filter holding its condition locally, as a table or a saved context would
function FilterDemo({ mode }: { mode: 'filter' | 'context' }) {
  const [value, setValue] = useState<FilterCondition | null>(null);
  return (
    <div className="flex flex-col items-start gap-3">
      <DateFilter name="dueOn" label="Due" mode={mode} value={value} onChange={setValue} />
      <pre className="rounded-md bg-muted p-3 text-xs">{JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}

export const FilterMode: Story = { render: () => <FilterDemo mode="filter" /> };

export const ContextMode: Story = { render: () => <FilterDemo mode="context" /> };
