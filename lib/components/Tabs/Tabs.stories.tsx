import type { Meta, StoryObj } from '@storybook/react';
import { Tabs } from './Tabs';

const meta: Meta<typeof Tabs> = {
  title: 'Components/Tabs',
  component: Tabs,
  parameters: { layout: 'padded' },
};
export default meta;

const tabs = [
  { value: 'overview', label: 'Overview', content: <p className="p-4 text-sm">Overview</p> },
  { value: 'prices', label: 'Prices', count: 12, content: <p className="p-4 text-sm">Prices</p> },
  { value: 'rules', label: 'Sourcing Rules', count: 4, content: <p className="p-4 text-sm">Sourcing rules</p> },
  { value: 'history', label: 'Price History', content: <p className="p-4 text-sm">Price history</p> },
];

// The active pill slides between tabs; Tab to the list, then ← / → move between tabs with the focus ring shown
export const Default: StoryObj<typeof Tabs> = {
  render: () => <Tabs tabs={tabs} defaultValue="overview" />,
};
