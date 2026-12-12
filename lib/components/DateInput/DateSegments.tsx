import type React from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { cn } from '../../../shadcn/utils';
import {
  DATE_SEGMENT_LENGTHS,
  type DateSegment,
  type DateSegmentLayout,
  isEmptyDateParts,
  isWithinDays,
  parseDateParts,
  toDateParts,
  typeDatePart,
  typedDigits,
  visibleMonthFromParts,
} from './dateParts';
import { SegmentInput } from './SegmentInput';

// A picker's typing field: an input's frame around the boxes, the calendar button sitting at its right
export const DATE_FIELD_CLASS =
  'bg-input/30 border-input flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border pl-3 pr-10 text-base shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-1 has-[input[aria-invalid=true]]:border-destructive has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 md:text-sm';

// A filter popover's typing bar above its calendar
export const DATE_BAR_CLASS =
  'inline-flex h-8 items-center rounded-lg border border-input bg-card px-2 text-sm shadow-xs focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-1';

export const SEGMENT_SEPARATOR_CLASS = 'px-0.5 text-muted-foreground select-none';

export interface DateSegmentsProps {
  // The committed date the boxes show; typing that isn't a complete, valid date yet stays in the boxes
  value?: Date;
  // A complete, real date within the bounds, or undefined once every box is emptied
  onChange: (date: Date | undefined) => void;
  layout: DateSegmentLayout;
  minDay?: Date;
  maxDay?: Date;
  // The month read for what isn't typed yet (a day's last-day check), usually the calendar's month
  referenceMonth: Date;
  // The month a calendar should follow while typing
  onDraftMonth?: (month: Date) => void;
  // Names the group for assistive tech
  label?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  // The first box, for focusing the field (a form's error focus)
  inputRef?: React.Ref<HTMLInputElement>;
  onOpenCalendar?: () => void;
  // The last box filled with a date that was taken, so focus can move on (a range's end, a time)
  onFilled?: () => void;
  // Enter in the boxes: the typed date when it's complete and within the bounds, undefined when every box is empty;
  // nothing while the typing isn't a date yet. Without it Enter does what it does in the page (a form's submit)
  onEnter?: (date: Date | undefined) => void;
  // Focus left the boxes
  onLeave?: () => void;
  className?: string;
}

// Day, month and year boxes in the order and with the separator the locale writes a date, each checked as typed: no
// day or month 00, no day past the month's last, no month past 12; the date is taken once complete and within bounds,
// and leaving with anything else shows the committed date again
export const DateSegments: React.FC<DateSegmentsProps> = ({
  value,
  onChange,
  layout,
  minDay,
  maxDay,
  referenceMonth,
  onDraftMonth,
  label,
  id,
  name,
  disabled,
  invalid,
  inputRef,
  onOpenCalendar,
  onFilled,
  onEnter,
  onLeave,
  className,
}) => {
  const [parts, setParts] = useState(() => toDateParts(value));
  const refs = useRef<Record<DateSegment, HTMLInputElement | null>>({ day: null, month: null, year: null });
  const valueTime = value?.getTime() ?? null;

  useEffect(() => {
    setParts(toDateParts(valueTime === null ? undefined : new Date(valueTime)));
  }, [valueTime]);

  const type = (segment: DateSegment, index: number, raw: string) => {
    const next = typeDatePart(parts, segment, raw, referenceMonth);
    if (!next) return;
    setParts(next);
    onDraftMonth?.(visibleMonthFromParts(next, referenceMonth));

    if (isEmptyDateParts(next)) {
      if (value) onChange(undefined);
      return;
    }

    const full = typedDigits(raw, DATE_SEGMENT_LENGTHS[segment]).length === DATE_SEGMENT_LENGTHS[segment];
    const date = parseDateParts(next);
    const taken = !!date && isWithinDays(date, minDay, maxDay);
    if (date && taken) onChange(date);
    if (!full) return;

    const following = layout.order[index + 1];
    if (following) refs.current[following]?.focus();
    else if (taken) onFilled?.();
  };

  const keyDown = (index: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && onEnter) {
      e.preventDefault();
      if (isEmptyDateParts(parts)) {
        onEnter(undefined);
        return;
      }
      const date = parseDateParts(parts);
      if (date && isWithinDays(date, minDay, maxDay)) onEnter(date);
      return;
    }
    if (e.key === 'ArrowDown' && onOpenCalendar) {
      e.preventDefault();
      onOpenCalendar();
      return;
    }
    const previous = layout.order[index - 1];
    if (e.key === 'Backspace' && !e.currentTarget.value && previous) {
      e.preventDefault();
      refs.current[previous]?.focus();
    }
  };

  const leave = (e: React.FocusEvent<HTMLFieldSetElement>) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setParts(toDateParts(value));
    onLeave?.();
  };

  return (
    <fieldset
      aria-label={label}
      dir={layout.direction}
      className={cn('m-0 flex min-w-0 items-center border-0 p-0', className)}
      onBlur={leave}
    >
      {layout.order.map((segment, index) => (
        <Fragment key={segment}>
          {index > 0 && <span className={SEGMENT_SEPARATOR_CLASS}>{layout.separator}</span>}
          <SegmentInput
            fits={[layout.placeholders[segment], '0'.repeat(DATE_SEGMENT_LENGTHS[segment])]}
            ref={(node) => {
              refs.current[segment] = node;
              if (index > 0 || !inputRef) return;
              if (typeof inputRef === 'function') inputRef(node);
              else inputRef.current = node;
            }}
            id={index === 0 ? id : undefined}
            name={index === 0 ? name : undefined}
            value={parts[segment]}
            placeholder={layout.placeholders[segment]}
            aria-label={layout.names[segment]}
            inputMode="numeric"
            autoComplete="off"
            maxLength={DATE_SEGMENT_LENGTHS[segment]}
            disabled={disabled}
            aria-invalid={invalid}
            onChange={(e) => type(segment, index, e.target.value)}
            onKeyDown={keyDown(index)}
          />
        </Fragment>
      ))}
    </fieldset>
  );
};
