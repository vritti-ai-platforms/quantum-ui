import type { Meta, StoryObj } from '@storybook/react';
import { ClipboardList, PackageCheck, PackageOpen, Plus, Settings, Truck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../Button';
import type { StepProgressMode } from '../StepProgressIndicator';
import { PageHeader } from './PageHeader';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';

const meta: Meta<typeof PageHeader> = {
  title: 'Components/PageHeader',
  component: PageHeader,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const orderSteps = [
  { label: 'Unfulfilled', icon: <ClipboardList className="size-4" /> },
  { label: 'Packing', icon: <PackageOpen className="size-4" /> },
  { label: 'Shipment pending', icon: <PackageCheck className="size-4" /> },
  { label: 'Ready for pickup', icon: <Truck className="size-4" /> },
  { label: 'Fulfilled', icon: <PackageCheck className="size-4" /> },
];

export const Basic: Story = {
  args: {
    title: 'Orders',
    description: 'Every order placed across your sites.',
    actions: <Button size="sm">New order</Button>,
  },
};

// A page with a feature activity: a quiet Activity icon button leads the actions, set off by a divider, so the primary
// action keeps the trailing edge. It opens the activity in a drawer
export const WithActivity: Story = {
  args: {
    title: 'Units of Measure',
    description: '3 measures',
    activity: {
      title: 'Units of Measure Activity',
      description: 'Who added, changed and removed units and measures',
      content: 'The activity feed',
    },
    actions: <Button startAdornment={<Plus className="size-4" />}>Add Measure</Button>,
  },
};

// Collapsible stepper (controlled): the toggle sits after the actions; collapsed, the compact row replaces the
// description, and resting the pointer on it expands the stepper in place until the pointer leaves
function OrderHeaderStory() {
  const [mode, setMode] = useState<StepProgressMode>('expanded');
  const [viewed, setViewed] = useState(3);
  return (
    <PageHeader
      title="SO-1001"
      description="Online · Web · Placed 10 Dec"
      actions={
        <Button size="sm" variant="outline">
          View
        </Button>
      }
      stepper={{
        steps: orderSteps,
        currentStep: 3,
        selectedStep: viewed,
        isStepClickable: (step) => step <= 3,
        onStepClick: setViewed,
      }}
      stepperMode={mode}
      onStepperModeChange={setMode}
    />
  );
}

export const WithStepper: Story = {
  render: () => <OrderHeaderStory />,
};

export const StepperCollapsed: Story = {
  args: {
    title: 'SO-1001',
    description: 'Online · Web · Placed 10 Dec',
    stepper: { steps: orderSteps, currentStep: 2, progress: 60 },
    defaultStepperMode: 'collapsed',
  },
};

// Wizards keep the bar expanded with no toggle
export const WizardStepper: Story = {
  args: {
    title: 'New catalog',
    description: 'Name the catalog, then add its listings.',
    stepper: {
      steps: [
        { label: 'Details', icon: <Settings className="size-4" /> },
        { label: 'Listings', icon: <ClipboardList className="size-4" /> },
        { label: 'Review', icon: <PackageCheck className="size-4" /> },
      ],
      currentStep: 2,
    },
    stepperCollapsible: false,
  },
};

export const Skeletons: Story = {
  render: () => (
    <div className="flex flex-col gap-10">
      <PageHeaderSkeleton />
      <PageHeaderSkeleton showStepper />
      <PageHeaderSkeleton showStepper stepperMode="collapsed" stepperSteps={7} />
      <PageHeaderSkeleton showStepper stepperCollapsible={false} showActions={false} stepperSteps={3} />
    </div>
  ),
};
