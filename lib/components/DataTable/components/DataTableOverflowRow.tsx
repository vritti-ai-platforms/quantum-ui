import { Ellipsis } from 'lucide-react';
import { Fragment, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '../../../../shadcn/shadcnPopover';
import { cn } from '../../../../shadcn/utils';
import { Button } from '../../Button';
import { Separator } from '../../Separator';
import { actionsThatFit } from '../actionsThatFit';

// gap-2 between the items on the row
const GAP = 8;

export interface OverflowItem {
  key: string;
  node: ReactNode;
  // What is laid out out of sight to read the item's width, when rendering the item itself twice would act twice
  measure?: ReactNode;
  // Counted on More while the item sits in it
  active?: boolean;
}

interface DataTableOverflowRowProps {
  items: OverflowItem[];
  // Set apart after the items, behind a separator
  trailing?: OverflowItem;
  justify: 'start' | 'end';
  // Close More once a button in it is picked; one that opens a menu of its own keeps it open
  closeOnPick?: boolean;
  // The items as they sit in More
  moreClassName?: string;
}

// Items on one line: those that fit stay on the row in order, the rest move into a More popover that renders the same
// nodes, so their state, permissions and tips come along
export function DataTableOverflowRow({
  items,
  trailing,
  justify,
  closeOnPick = false,
  moreClassName,
}: DataTableOverflowRowProps) {
  const all = trailing ? [...items, trailing] : items;
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ count: all.length, moreWidth: 0 });
  const [moreOpen, setMoreOpen] = useState(false);

  // Every item is laid out once, out of sight, to read its width; the row re-fits when it or an item resizes
  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    const refit = () => {
      const widths = Array.from(measure.children, (element) => (element as HTMLElement).offsetWidth);
      const moreWidth = widths.pop() ?? 0;
      const count = actionsThatFit(widths, moreWidth, container.clientWidth, GAP);
      setFit((current) =>
        current.count === count && current.moreWidth === moreWidth ? current : { count, moreWidth },
      );
    };
    refit();
    const observer = new ResizeObserver(refit);
    observer.observe(container);
    observer.observe(measure);
    return () => observer.disconnect();
  }, []);

  const count = Math.min(fit.count, all.length);
  const onRow = all.slice(0, count);
  const inMore = all.slice(count);
  const trailingInMore = Boolean(trailing) && inMore.length > 0;
  const moreItems = trailingInMore ? inMore.slice(0, -1) : inMore;
  const activeInMore = inMore.filter((item) => item.active).length;

  const closeOnAction = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('[aria-haspopup]')) return;
    if (target.closest('button, [role="menuitem"]')) setMoreOpen(false);
  };

  const moreButton = (
    <Button
      size="sm"
      variant="outline"
      className="h-8 shrink-0 text-sm"
      startAdornment={<Ellipsis className="size-4" />}
    >
      More
    </Button>
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative flex min-w-0 flex-1 items-center gap-2',
        justify === 'end' ? 'justify-end' : 'justify-start',
      )}
      style={{ minWidth: fit.moreWidth }}
    >
      <div
        ref={measureRef}
        aria-hidden
        inert
        className={cn(
          'pointer-events-none invisible absolute top-0 flex w-max items-center gap-2',
          justify === 'end' ? 'right-0' : 'left-0',
        )}
      >
        {all.map((item) => (
          <div key={item.key} className="flex shrink-0 items-center gap-2">
            {item === trailing && <Separator orientation="vertical" className="h-5" />}
            {item.measure ?? item.node}
          </div>
        ))}
        {moreButton}
      </div>
      {onRow.map((item) => (
        <Fragment key={item.key}>
          {item === trailing && items.length > 0 && <Separator orientation="vertical" className="h-5" />}
          {item.node}
        </Fragment>
      ))}
      {inMore.length > 0 && (
        <Popover open={moreOpen} onOpenChange={setMoreOpen}>
          <div className="relative shrink-0">
            <PopoverTrigger asChild>{moreButton}</PopoverTrigger>
            {activeInMore > 0 && (
              <span className="pointer-events-none absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-0.5 text-2xs font-medium text-primary-foreground">
                {activeInMore}
              </span>
            )}
          </div>
          <PopoverContent
            align={justify}
            className={cn('flex w-auto flex-col p-1', moreClassName)}
            onClickCapture={closeOnPick ? closeOnAction : undefined}
          >
            {moreItems.map((item) => (
              <div key={item.key}>{item.node}</div>
            ))}
            {trailingInMore && trailing && (
              <>
                {moreItems.length > 0 && <Separator className="my-1" />}
                <div>{trailing.node}</div>
              </>
            )}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

DataTableOverflowRow.displayName = 'DataTableOverflowRow';
