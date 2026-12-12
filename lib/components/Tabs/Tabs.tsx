import * as TabsPrimitive from '@radix-ui/react-tabs';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import type React from 'react';
import { useId, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Tabs as ShadcnTabs,
  TabsContent as ShadcnTabsContent,
  TabsList as ShadcnTabsList,
  TabsTrigger as ShadcnTabsTrigger,
} from '../../../shadcn/shadcnTabs';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../shadcn/shadcnTooltip';
import { cn } from '../../../shadcn/utils';
import { formatNumber } from '../../utils/format';
import { getLocale } from '../../utils/locale';
import { lockedTip, PermissionLockIcon, usePermissionGate } from '../PermissionGate';
import { Skeleton } from '../Skeleton/Skeleton';

export interface TabItem {
  value: string;
  label: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  permission?: string;
  // How many records the tab holds, drawn beside the label; left out, the tab shows no count
  count?: number;
  // The count is on its way: a placeholder holds its place so the label doesn't shift when it lands
  countLoading?: boolean;
  // Set internally by permission gating: the upsell tip shown when a tab is plan/BU-locked
  lockTip?: string;
}

export interface TabsProps extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root> {
  tabs: TabItem[];
  listClassName?: string;
  contentClassName?: string;
  disabled?: boolean;
  mountStrategy?: 'active' | 'all';
  animated?: boolean;
  routeParam?: string;
}

interface TabsViewProps extends Omit<TabsProps, 'routeParam' | 'defaultValue' | 'value' | 'onValueChange'> {
  value: string;
  onValueChange: (value: string) => void;
}

// Drops tabs the role doesn't grant and disables plan/BU-locked ones with a lock + upsell tip
function useGatedTabs(tabs: TabItem[]): TabItem[] {
  const gate = usePermissionGate();
  const gated: TabItem[] = [];
  for (const tab of tabs) {
    if (!tab.permission) {
      gated.push(tab);
      continue;
    }
    const result = gate(tab.permission);
    if (!result.granted) continue;
    if (!result.locked) {
      gated.push(tab);
      continue;
    }
    gated.push({
      ...tab,
      disabled: true,
      lockTip: lockedTip(result),
      label: (
        <span className="inline-flex items-center gap-1.5">
          <PermissionLockIcon reason={result.reason} className="size-3.5" />
          {tab.label}
        </span>
      ),
    });
  }
  return gated;
}

// First tab a user can actually open — skips locked/disabled tabs so the default selection lands on a real one
function firstSelectableValue(tabs: TabItem[]): string | undefined {
  return (tabs.find((tab) => !tab.disabled) ?? tabs[0])?.value;
}

// Wraps a plan/BU-locked (disabled) trigger in a hover tooltip — disabled triggers don't emit hover, so the
// trigger sits inside a hoverable wrapper span (mirrors Button's locked tooltip)
function withLockTooltip(trigger: React.ReactNode, tab: TabItem): React.ReactNode {
  if (!tab.lockTip) return trigger;
  return (
    <TooltipProvider key={tab.value}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex cursor-not-allowed">{trigger}</span>
        </TooltipTrigger>
        <TooltipContent>{tab.lockTip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// A tab's count beside its label, in the locale's digits; a placeholder while it loads
function TabCount({ count, loading }: { count?: number; loading?: boolean }) {
  if (loading) return <Skeleton aria-hidden className="h-4 w-5 rounded-full" />;
  if (count === undefined) return null;
  return (
    <span className="rounded-full bg-muted px-1.5 text-xs leading-4 tabular-nums text-muted-foreground group-data-[state=active]:bg-primary/10 group-data-[state=active]:text-foreground">
      {formatNumber(count, { localeTag: getLocale() ?? 'en-US' }).primary}
    </span>
  );
}

// A tab's label with its count, when it has one
function TabLabel({ tab }: { tab: TabItem }) {
  if (tab.count === undefined && !tab.countLoading) return <>{tab.label}</>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {tab.label}
      <TabCount count={tab.count} loading={tab.countLoading} />
    </span>
  );
}

// Tabs root — URL-path-bound when routeParam is set, otherwise internal/controlled state
export function Tabs(props: TabsProps) {
  const tabs = useGatedTabs(props.tabs);
  if (props.routeParam) return <RoutedTabs {...props} tabs={tabs} routeParam={props.routeParam} />;
  return <StatefulTabs {...props} tabs={tabs} />;
}

Tabs.displayName = 'Tabs';

// Internal-state mode — preserves the original uncontrolled/`value`-controlled behavior
function StatefulTabs({ routeParam: _routeParam, defaultValue, value, onValueChange, tabs, ...rest }: TabsProps) {
  const [activeTab, setActiveTab] = useState(value ?? defaultValue ?? firstSelectableValue(tabs));

  function handleValueChange(newValue: string) {
    setActiveTab(newValue);
    onValueChange?.(newValue);
  }

  return <TabsView value={(value ?? activeTab) as string} onValueChange={handleValueChange} tabs={tabs} {...rest} />;
}

// URL-path mode — the active tab is read from / written to a route path param
function RoutedTabs({ routeParam, defaultValue, onValueChange, tabs, ...rest }: TabsProps & { routeParam: string }) {
  const params = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const fallback = (defaultValue as string) ?? firstSelectableValue(tabs) ?? '';
  const current = params[routeParam] ?? fallback;

  function handleValueChange(newValue: string) {
    const existing = params[routeParam];
    if (existing) {
      const segments = pathname.split('/');
      const index = segments.lastIndexOf(existing);
      if (index >= 0) {
        segments[index] = newValue;
        navigate(segments.join('/'));
      } else {
        navigate(`${pathname.replace(/\/+$/, '')}/${newValue}`);
      }
    } else {
      navigate(`${pathname.replace(/\/+$/, '')}/${newValue}`);
    }
    onValueChange?.(newValue);
  }

  return <TabsView value={current} onValueChange={handleValueChange} tabs={tabs} {...rest} />;
}

// Presentational tabs — fully controlled by value + onValueChange
function TabsView({
  value,
  onValueChange,
  tabs,
  className,
  listClassName,
  contentClassName,
  disabled,
  mountStrategy = 'active',
  animated = true,
  ...props
}: TabsViewProps) {
  const layoutId = useId();
  const rootClassName = cn('min-h-0 flex-1', className);
  const contentBaseClassName = 'flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1';

  if (!animated) {
    return (
      <ShadcnTabs value={value} onValueChange={onValueChange} className={rootClassName} {...props}>
        <ShadcnTabsList className={listClassName}>
          {tabs.map((tab) =>
            withLockTooltip(
              <ShadcnTabsTrigger
                key={tab.value}
                value={tab.value}
                disabled={disabled || tab.disabled}
                className={cn('group', tab.className)}
              >
                <TabLabel tab={tab} />
              </ShadcnTabsTrigger>,
              tab,
            ),
          )}
        </ShadcnTabsList>
        {tabs.map((tab) => (
          <ShadcnTabsContent
            key={tab.value}
            value={tab.value}
            forceMount={mountStrategy === 'all' ? true : undefined}
            className={cn(contentBaseClassName, contentClassName, tab.contentClassName)}
          >
            {tab.content}
          </ShadcnTabsContent>
        ))}
      </ShadcnTabs>
    );
  }

  const activeTabItem = tabs.find((t) => t.value === value);

  return (
    <ShadcnTabs value={value} onValueChange={onValueChange} className={rootClassName} {...props}>
      <LayoutGroup id={layoutId}>
        <ShadcnTabsList className={listClassName}>
          {tabs.map((tab) =>
            withLockTooltip(
              <TabsPrimitive.Trigger
                key={tab.value}
                value={tab.value}
                disabled={disabled || tab.disabled}
                className={cn(
                  'group relative inline-flex items-center justify-center gap-1.5',
                  'rounded-md px-3 py-1',
                  'text-sm font-medium whitespace-nowrap',
                  'text-muted-foreground',
                  'data-[state=active]:text-foreground',
                  'transition-colors duration-150',
                  'outline-none',
                  'disabled:pointer-events-none disabled:opacity-50',
                  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
                  tab.className,
                )}
              >
                {value === tab.value && (
                  <motion.span
                    layoutId="tab-pill"
                    className="absolute inset-0 rounded-md bg-card shadow-sm"
                    transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.05 }}
                  />
                )}
                <span className="relative z-10">
                  <TabLabel tab={tab} />
                </span>
                {/* The focus ring on a layer above the sliding pill, which would otherwise cover it as it moves */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-20 rounded-md group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
                />
              </TabsPrimitive.Trigger>,
              tab,
            ),
          )}
        </ShadcnTabsList>
      </LayoutGroup>
      <AnimatePresence mode="wait" initial={false}>
        {activeTabItem && (
          <motion.div
            key={activeTabItem.value}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={cn(contentBaseClassName, 'outline-none', contentClassName, activeTabItem.contentClassName)}
          >
            {activeTabItem.content}
          </motion.div>
        )}
      </AnimatePresence>
    </ShadcnTabs>
  );
}

export const TabsList = ShadcnTabsList;
export const TabsContent = ShadcnTabsContent;
export const TabsTrigger = ShadcnTabsTrigger;
