import type { Meta, StoryObj } from '@storybook/react';
import { Badge } from '../Badge';
import { IssuesIndicator } from './IssuesIndicator';

const meta: Meta<typeof IssuesIndicator> = {
  title: 'Components/IssuesIndicator',
  component: IssuesIndicator,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof IssuesIndicator>;

export const Warning: Story = {
  args: {
    issues: [
      {
        id: 'late',
        title: 'Late to order',
        detail: "Ordered now, its supplier's lead time can't get it here by its needed-by date.",
      },
    ],
  },
};

export const Critical: Story = {
  args: {
    title: 'Paracetamol 500 mg',
    issues: [
      {
        id: 'blocked',
        title: 'Purchasing blocked',
        detail: 'Blocked at this site: recalled batch.',
        severity: 'critical',
      },
      {
        id: 'late',
        title: 'Late for need',
        detail: 'Needed by 20 Dec; the earliest the supplier can deliver is 21 Dec.',
      },
    ],
  },
};

export const Grouped: Story = {
  args: {
    title: 'Amoxicillin 250 mg',
    summary: '3 issues to review — 1 hold blocking payment',
    issues: [
      {
        id: 'short',
        group: 'Receiving',
        title: 'Short delivery',
        detail: '10 fewer than ordered.',
        meta: <Badge variant="outline">GR-0012</Badge>,
        onSelect: () => undefined,
      },
      {
        id: 'price',
        group: 'Invoice Holds',
        title: 'Price variance',
        detail: 'Invoiced at 64.00 against 62.00 ordered.',
        severity: 'critical',
        meta: <Badge variant="warning">Blocks payment</Badge>,
        onSelect: () => undefined,
      },
      {
        id: 'qty',
        group: 'Invoice Holds',
        title: 'Quantity variance',
        severity: 'info',
        onSelect: () => undefined,
      },
    ],
  },
};
