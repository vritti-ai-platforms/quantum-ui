import type React from 'react';
import { forwardRef } from 'react';
import { cn } from '../../../shadcn/utils';

const SEGMENT_INPUT_CLASS =
  'col-start-1 row-start-1 w-0 min-w-full bg-transparent p-0 text-center tabular-nums outline-none placeholder:text-muted-foreground disabled:pointer-events-none';

export interface SegmentInputProps extends React.ComponentPropsWithoutRef<'input'> {
  // Every text the box must fit — its placeholder, its widest value — so a wide letter ("MM", "a.m.") never overflows
  fits: string[];
}

// One box of a date or time field, as wide as the widest text it shows: hidden copies of those texts share its grid
// cell and size it, the input filling what they leave
export const SegmentInput = forwardRef<HTMLInputElement, SegmentInputProps>(({ fits, className, ...props }, ref) => (
  <span className="inline-grid">
    {fits.map((text) => (
      <span
        key={text}
        aria-hidden
        className="invisible col-start-1 row-start-1 whitespace-pre px-[0.25ch] text-center tabular-nums"
      >
        {text}
      </span>
    ))}
    <input ref={ref} className={cn(SEGMENT_INPUT_CLASS, className)} {...props} />
  </span>
));
SegmentInput.displayName = 'SegmentInput';
