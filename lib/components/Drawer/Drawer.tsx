import type { LucideIcon } from 'lucide-react';
import type React from 'react';
import { useRef } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../../../shadcn/shadcnSheet';
import { cn } from '../../../shadcn/utils';
import type { DialogHandle } from '../../hooks/useDialog';
import { isTopmostDialog, useDialogLayer } from '../Dialog/dialogLayer';

export type DrawerSide = 'left' | 'right' | 'top' | 'bottom';

export interface DrawerProps {
  handle: DialogHandle;
  /** The edge of the screen it slides in from; the right unless said otherwise. */
  side?: DrawerSide;
  /** Its width from the left or right, or its height from the top or bottom: px, or any CSS length. Never past the screen. */
  size?: number | string;
  icon?: LucideIcon;
  title: React.ReactNode;
  description: React.ReactNode;
  className?: string;
  /** Mounted only while it is open. Scrolls when it is taller than the drawer. */
  children: React.ReactNode;
}

// A panel over the whole page, its top bar included, reaching from one end of the screen to the other along its edge.
// Opened with a useDialog() handle
export const Drawer: React.FC<DrawerProps> = ({
  handle,
  side = 'right',
  size = 480,
  icon: Icon,
  title,
  description,
  className,
  children,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const isSideways = side === 'left' || side === 'right';
  useDialogLayer();

  return (
    <Sheet open={handle.isOpen} onOpenChange={handle.onOpenChange}>
      <SheetContent
        ref={contentRef}
        side={side}
        className={cn(
          'flex max-h-dvh max-w-full flex-col gap-0 bg-background p-0 sm:max-w-full',
          isSideways && 'h-dvh',
          className,
        )}
        style={isSideways ? { width: size } : { height: size }}
        onInteractOutside={(event) => {
          if (!isTopmostDialog(contentRef.current)) event.preventDefault();
        }}
      >
        <div className="flex shrink-0 items-start gap-3 border-b py-4 pr-12 pl-6">
          {Icon && (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-ink">
              <Icon className="size-4" />
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <SheetTitle className="text-base leading-tight">{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
};

Drawer.displayName = 'Drawer';
