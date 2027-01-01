import type { Meta, StoryObj } from '@storybook/react';
import { History } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import { Button } from '../Button';
import { Drawer, type DrawerProps } from './Drawer';

const meta: Meta<typeof Drawer> = { title: 'Components/Drawer', component: Drawer, tags: ['autodocs'] };

export default meta;
type Story = StoryObj<typeof meta>;

function DrawerStory(props: Partial<DrawerProps>) {
  const drawer = useDialog();
  return (
    <>
      <Button onClick={drawer.open}>Open</Button>
      <Drawer handle={drawer} icon={History} title="Activity" description="What everyone did here" {...props}>
        What it shows
      </Drawer>
    </>
  );
}

export const Right: Story = { render: () => <DrawerStory /> };
export const WideLeft: Story = { render: () => <DrawerStory side="left" size="60vw" /> };
export const Bottom: Story = { render: () => <DrawerStory side="bottom" size={320} /> };
