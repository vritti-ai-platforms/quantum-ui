import type React from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { cn } from '../../../shadcn/utils';
import { SEGMENT_SEPARATOR_CLASS } from './DateSegments';
import {
  TIME_DIGIT_LENGTH,
  type TimeParts,
  type TimePeriod,
  type TimeSegment,
  type TimeSegmentLayout,
  timeFromParts,
  toTimeParts,
  typedDigits,
  typeTimePart,
} from './dateParts';
import { SegmentInput } from './SegmentInput';

export interface TimeSegmentsProps {
  // The committed HH:mm (24-hour), or '' for none
  value: string;
  // A complete HH:mm (24-hour), or '' once the hour and minute are emptied
  onChange: (time: string) => void;
  layout: TimeSegmentLayout;
  // Names the group for assistive tech
  label?: string;
  disabled?: boolean;
  invalid?: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
  onOpenCalendar?: () => void;
  onLeave?: () => void;
  className?: string;
}

// Hour and minute boxes, plus the day period (AM/PM in the locale's words) where the locale writes a 12-hour clock, in
// the order the locale writes a time; an hour past 23 (01–12 on a 12-hour clock) or a minute past 59 is refused as typed
export const TimeSegments: React.FC<TimeSegmentsProps> = ({
  value,
  onChange,
  layout,
  label,
  disabled,
  invalid,
  inputRef,
  onOpenCalendar,
  onLeave,
  className,
}) => {
  const [parts, setParts] = useState<TimeParts>(() => toTimeParts(value, layout.hour12));
  const refs = useRef<Record<TimeSegment, HTMLInputElement | null>>({ hour: null, minute: null, period: null });

  useEffect(() => {
    setParts(toTimeParts(value, layout.hour12));
  }, [value, layout.hour12]);

  const take = (next: TimeParts) => {
    setParts(next);
    const time = timeFromParts(next, layout.hour12);
    if (time) onChange(time);
    else if (!next.hour && !next.minute && value) onChange('');
  };

  const focusAfter = (index: number) => {
    const following = layout.order[index + 1];
    if (following) refs.current[following]?.focus();
  };

  const type = (segment: 'hour' | 'minute', index: number, raw: string) => {
    const next = typeTimePart(parts, segment, raw, layout.hour12);
    if (!next) return;
    take(next);
    if (typedDigits(raw, TIME_DIGIT_LENGTH).length === TIME_DIGIT_LENGTH) focusAfter(index);
  };

  const setPeriod = (period: TimePeriod, index: number) => {
    take({ ...parts, period });
    focusAfter(index);
  };

  const keyDown = (segment: TimeSegment, index: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && onOpenCalendar && segment !== 'period') {
      e.preventDefault();
      onOpenCalendar();
      return;
    }
    const previous = layout.order[index - 1];
    if (e.key === 'Backspace' && (segment === 'period' || !e.currentTarget.value) && previous) {
      e.preventDefault();
      refs.current[previous]?.focus();
      return;
    }
    if (segment !== 'period') return;

    const key = e.key.toLocaleLowerCase();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === ' ') {
      e.preventDefault();
      setPeriod(parts.period === 'am' ? 'pm' : 'am', index);
    } else if (key === 'a' || key === layout.periods.am.charAt(0).toLocaleLowerCase()) {
      e.preventDefault();
      setPeriod('am', index);
    } else if (key === 'p' || key === layout.periods.pm.charAt(0).toLocaleLowerCase()) {
      e.preventDefault();
      setPeriod('pm', index);
    }
  };

  const leave = (e: React.FocusEvent<HTMLFieldSetElement>) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setParts(toTimeParts(value, layout.hour12));
    onLeave?.();
  };

  return (
    <fieldset
      aria-label={label}
      dir={layout.direction}
      className={cn('m-0 flex min-w-0 items-center border-0 p-0', className)}
      onBlur={leave}
    >
      {layout.order.map((segment, index) => {
        const setRef = (node: HTMLInputElement | null) => {
          refs.current[segment] = node;
          if (index > 0 || !inputRef) return;
          if (typeof inputRef === 'function') inputRef(node);
          else inputRef.current = node;
        };
        const separator =
          index === 0 ? null : segment === 'minute' && layout.order[index - 1] === 'hour' ? layout.separator : ' ';

        return (
          <Fragment key={segment}>
            {separator === ' ' ? (
              <span className="w-1" />
            ) : (
              separator && <span className={SEGMENT_SEPARATOR_CLASS}>{separator}</span>
            )}
            {segment === 'period' ? (
              <SegmentInput
                fits={[layout.periods.am, layout.periods.pm]}
                ref={setRef}
                value={parts.hour || parts.minute || value ? layout.periods[parts.period] : ''}
                placeholder={layout.periods.am}
                aria-label={layout.names.period}
                readOnly
                disabled={disabled}
                aria-invalid={invalid}
                className="cursor-default"
                onKeyDown={keyDown(segment, index)}
              />
            ) : (
              <SegmentInput
                fits={[segment === 'hour' ? 'hh' : 'mm', '0'.repeat(TIME_DIGIT_LENGTH)]}
                ref={setRef}
                value={parts[segment]}
                placeholder={segment === 'hour' ? 'hh' : 'mm'}
                aria-label={layout.names[segment]}
                inputMode="numeric"
                autoComplete="off"
                maxLength={TIME_DIGIT_LENGTH}
                disabled={disabled}
                aria-invalid={invalid}
                onChange={(e) => type(segment, index, e.target.value)}
                onKeyDown={keyDown(segment, index)}
              />
            )}
          </Fragment>
        );
      })}
    </fieldset>
  );
};
