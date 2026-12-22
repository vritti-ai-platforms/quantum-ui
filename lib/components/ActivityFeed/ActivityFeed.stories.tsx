import type { Meta, StoryObj } from '@storybook/react';
import {
  Braces,
  Check,
  CircleCheckBig,
  ListPlus,
  Monitor,
  Pencil,
  Plug,
  Send,
  Smartphone,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ActivityFeed } from './ActivityFeed';
import { ActivityFeedSkeleton } from './ActivityFeedSkeleton';
import {
  type ActivityFeedCalendar,
  ActivityFeedCalendarViewValues,
  ActivityPeriodUnitValues,
  activityPeriodOf,
  activityUnitOf,
} from './activityCalendar';
import type { ActivityFeedItem } from './activityFeed.types';
import type { ActivityFeedDensity } from './useActivityFeedDensity';

const meta: Meta<typeof ActivityFeed> = {
  title: 'Components/ActivityFeed',
  component: ActivityFeed,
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
type Story = StoryObj<typeof ActivityFeed>;

const ZONE = 'Asia/Kolkata';
const DAY = 86_400_000;
const PAGE = 50;

const WEB = { label: 'Web', title: 'Through the web app', icon: <Monitor /> };
const MOBILE = { label: 'Mobile', title: 'Through the mobile app', icon: <Smartphone /> };
const AI = { label: 'AI', title: 'Through an AI assistant', icon: <Sparkles />, accent: true };
const GRAPHQL = { label: 'GraphQL', title: 'Through the GraphQL API', icon: <Braces /> };
const HTTP = { label: 'HTTP', title: 'Through the HTTP API', icon: <Plug /> };

const SAMPLES: Omit<ActivityFeedItem, 'id' | 'timestamp'>[] = [
  {
    actor: { name: 'Meera Iyer', kind: 'person' },
    platform: WEB,
    message: 'approved the purchase',
    icon: <Check />,
    tone: 'success',
  },
  {
    actor: { name: 'System', kind: 'system' },
    message: 'completed the purchase: everything received is invoiced',
    icon: <CircleCheckBig />,
    tone: 'success',
  },
  {
    actor: { name: 'Shashank', kind: 'person' },
    platform: AI,
    message: 'changed Paracetamol 500 mg',
    details: 'Quantity 20 → 30 strips',
    icon: <Pencil />,
  },
  {
    actor: { name: 'Pharma ERP Sync', kind: 'app' },
    platform: HTTP,
    message: 'added 12 items',
    details: 'Amoxicillin 500 mg · Pantoprazole 40 mg · ORS sachets · 9 more',
    icon: <ListPlus />,
    tone: 'primary',
  },
  {
    actor: { name: 'Storefront', kind: 'app' },
    platform: GRAPHQL,
    message: 'changed the notes',
    details: 'Notes changed to “Deliver before Friday”',
    icon: <StickyNote />,
  },
  {
    actor: { name: 'Ravi Kumar', kind: 'person' },
    platform: MOBILE,
    message: 'submitted it for approval',
    icon: <Send />,
    tone: 'info',
  },
];

type Scenario = 'day' | 'twoDays' | 'fourWeeks' | 'busyWeeks' | 'year';

// Returns a sample history, newest first and the same every time, shaped by the scenario
function historyOf(scenario: Scenario): ActivityFeedItem[] {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const days: [number, number][] = [];
  const end = Date.UTC(2026, 11, 18);
  if (scenario === 'day') days.push([end, 14]);
  else if (scenario === 'twoDays') days.push([end - DAY, 9], [end, 7]);
  else if (scenario === 'fourWeeks') {
    for (const [offset, count] of [
      [27, 5],
      [24, 3],
      [23, 2],
      [16, 6],
      [9, 4],
      [0, 3],
    ])
      days.push([end - offset * DAY, count]);
  } else {
    const span = scenario === 'busyWeeks' ? 35 : 362;
    for (let offset = span; offset >= 0; offset--) {
      const count = random() < 0.2 ? 0 : Math.round(random() * 6);
      if (count > 0) days.push([end - offset * DAY, count]);
    }
  }
  const items: ActivityFeedItem[] = [];
  for (const [day, count] of days) {
    for (let index = 0; index < count; index++) {
      const sample = SAMPLES[Math.floor(random() * SAMPLES.length)];
      const at = day + (2.5 + random() * 12) * 3_600_000;
      items.push({ ...sample, id: `${at}-${index}`, timestamp: new Date(at).toISOString() });
    }
  }
  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

// Returns the view the server picks for a span of days: hours under three, days up to forty, a year beyond
function viewOfSpan(days: number) {
  if (days <= 2) return ActivityFeedCalendarViewValues.HOURS;
  if (days <= 40) return ActivityFeedCalendarViewValues.DAYS;
  return ActivityFeedCalendarViewValues.YEAR;
}

// Returns the calendar the server would answer for a sample history
function calendarOf(history: ActivityFeedItem[], year: number | undefined): ActivityFeedCalendar {
  if (history.length === 0) return { view: ActivityFeedCalendarViewValues.NONE };
  const first = history[history.length - 1].timestamp;
  const last = history[0].timestamp;
  const firstDay = activityPeriodOf(first, ActivityPeriodUnitValues.DAY, ZONE);
  const lastDay = activityPeriodOf(last, ActivityPeriodUnitValues.DAY, ZONE);
  const days = Math.round((Date.parse(lastDay) - Date.parse(firstDay)) / DAY) + 1;
  const view = viewOfSpan(days);
  const shownYear = year ?? Number(lastDay.slice(0, 4));
  const counts = new Map<string, number>();
  for (const item of history) {
    const period = activityPeriodOf(item.timestamp, activityUnitOf(view), ZONE);
    if (view === ActivityFeedCalendarViewValues.YEAR && !period.startsWith(String(shownYear))) continue;
    counts.set(period, (counts.get(period) ?? 0) + 1);
  }
  const slots = [...counts]
    .map(([period, count]) => ({ period, count }))
    .sort((a, b) => a.period.localeCompare(b.period));
  if (view === ActivityFeedCalendarViewValues.YEAR) return { view, first, last, year: shownYear, slots };
  return { view, first, last, slots };
}

// Shows a feed over a sample history, paging and jumping in memory as the server would
function FeedDemo({ scenario }: { scenario: Scenario }) {
  const history = useMemo(() => historyOf(scenario), [scenario]);
  const [jump, setJump] = useState<string | null>(null);
  const [year, setYear] = useState<number>();
  const [loaded, setLoaded] = useState(PAGE);
  const [density, setDensity] = useState<ActivityFeedDensity>('detailed');
  const start = jump === null ? 0 : history.findIndex((item) => item.timestamp < jump);
  const from = start === -1 ? history.length : start;
  const items = history.slice(from, from + loaded);
  return (
    <ActivityFeed
      items={items}
      hasMore={from + loaded < history.length}
      onLoadMore={() => setLoaded((count) => count + PAGE)}
      calendar={calendarOf(history, year)}
      onYearChange={setYear}
      jump={jump}
      onJump={(next) => {
        setJump(next);
        setLoaded(PAGE);
      }}
      density={density}
      onDensityChange={setDensity}
      timeZone={ZONE}
      bottomGap={24}
    />
  );
}

export const OneDay: Story = { name: '1 day (hour strip)', render: () => <FeedDemo scenario="day" /> };

export const TwoDays: Story = { name: '2 days (hour strip)', render: () => <FeedDemo scenario="twoDays" /> };

export const FourWeeks: Story = {
  name: '4 weeks, 6 days (day strip)',
  render: () => <FeedDemo scenario="fourWeeks" />,
};

export const BusyFiveWeeks: Story = {
  name: 'Busy 5 weeks (day strip)',
  render: () => <FeedDemo scenario="busyWeeks" />,
};

export const AYear: Story = { name: 'A year (year calendar)', render: () => <FeedDemo scenario="year" /> };

export const NoActivity: Story = {
  args: {
    items: [],
    hasMore: false,
    calendar: { view: ActivityFeedCalendarViewValues.NONE },
    jump: null,
    density: 'detailed',
    onLoadMore: () => undefined,
    onJump: () => undefined,
    onYearChange: () => undefined,
    onDensityChange: () => undefined,
  },
};

export const LoadingDetailed: Story = { render: () => <ActivityFeedSkeleton /> };

export const LoadingCompact: Story = { render: () => <ActivityFeedSkeleton density="compact" /> };
