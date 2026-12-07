import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { cn } from '../../../../shadcn/utils';
import { DataTableOverflowRow, type OverflowItem } from './DataTableOverflowRow';

// Each action a node holds, with fragments opened up, so every one can sit on the bar or in More by itself
function flattenActions(node: ReactNode): ReactNode[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flattenActions(child.props.children)
      : [child],
  );
}

interface DataTableSelectionActionsProps {
  children?: ReactNode;
  // Set apart after the actions (Export)
  trailing?: ReactNode;
}

// The selection bar's actions on one line, those that do not fit in More, laid out there as menu rows
export function DataTableSelectionActions({ children, trailing }: DataTableSelectionActionsProps) {
  const actions: OverflowItem[] = flattenActions(children).map((node, index) => ({ key: `action-${index}`, node }));
  return (
    <DataTableOverflowRow
      items={actions}
      trailing={trailing ? { key: 'trailing', node: trailing } : undefined}
      justify="end"
      closeOnPick
      moreClassName={cn(
        'min-w-52 gap-0.5',
        '*:flex *:*:w-full [&_button]:w-full [&_button]:justify-start [&_button]:border-transparent [&_button]:bg-transparent [&_button]:shadow-none',
      )}
    />
  );
}

DataTableSelectionActions.displayName = 'DataTableSelectionActions';
