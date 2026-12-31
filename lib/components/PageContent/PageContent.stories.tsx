import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { PageHeader } from '../PageHeader';
import { Tabs } from '../Tabs';
import { PageContent, PageContentDetails, PageContentPanel, SidePanelListItem } from './PageContent';

const meta: Meta<typeof PageContent> = {
  title: 'Components/PageContent',
  component: PageContent,
  parameters: { layout: 'fullscreen' },
};
export default meta;

const MEASURES = Array.from({ length: 30 }, (_, index) => `Measure ${index + 1}`);

function SidePanelTab() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <PageContent mode="tab" data-testid="page-content">
      <PageContentPanel header="Measures">
        <div className="space-y-1 p-2">
          {MEASURES.map((measure) => (
            <SidePanelListItem key={measure} active={selected === measure} onClick={() => setSelected(measure)}>
              {measure}
            </SidePanelListItem>
          ))}
        </div>
      </PageContentPanel>
      <PageContentDetails isEmpty={!selected} emptyState="Pick a measure">
        {selected}
      </PageContentDetails>
    </PageContent>
  );
}

// mode="tab" ends the box 24px above the window's bottom when it is a tab's content; each panel scrolls by itself
export const TabMode: StoryObj<typeof PageContent> = {
  render: () => (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Units of Measure" description="Turn on the units you use." />
      <Tabs
        tabs={[
          { value: 'measures', label: 'Measures', content: <SidePanelTab /> },
          { value: 'packing', label: 'Packing Units', content: <SidePanelTab /> },
        ]}
        defaultValue="measures"
      />
    </div>
  ),
};
