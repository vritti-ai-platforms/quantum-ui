import { ChevronDown, ChevronUp } from 'lucide-react';
import React from 'react';
import { Input } from '../../../shadcn/shadcnInput';
import { cn } from '../../../shadcn/utils';
import Decimal from '../../utils/decimal';
import { withDisabledTip } from '../../utils/disabledTip';
import { Field, FieldDescription, FieldError, FieldLabel } from '../Field';
import {
  BoundAfterValue,
  boundWords,
  isOutOfBounds,
  NumberFieldLabelRow,
  NumberRuleChips,
} from '../Field/numberConstraints';
import { lockedTip, PermissionLockIcon, usePermission } from '../PermissionGate';

export interface TextFieldProps extends React.ComponentProps<'input'> {
  label?: string;
  description?: React.ReactNode;
  error?: string;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  positive?: boolean;
  nonZero?: boolean;
  integer?: boolean;
  /** The most decimals a number may have: a digit past them can't be typed or pasted, and 0 takes whole numbers only */
  decimals?: number;
  /** Permission code gating this field: hidden when not granted, disabled with a lock + upsell tip when locked */
  permission?: string;
}

// TextField molecule - Input + Label composition using Field system
export const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  (
    {
      label,
      description,
      error,
      className,
      id,
      disabled: disabledProp,
      permission,
      startAdornment,
      endAdornment,
      positive,
      nonZero,
      integer: integerProp,
      decimals: decimalsProp,
      onChange,
      style,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const fieldId = id || generatedId;
    const gate = usePermission(permission);
    const { granted, locked, reason } = gate;
    // enable = role ∧ plan ∧ BU: granted but locked renders disabled with the upsell as its tooltip
    const disabled = disabledProp || locked;
    const isNumberType = props.type === 'number';
    const integer = integerProp || decimalsProp === 0;
    const decimals = integer ? 0 : decimalsProp;
    const normalizedType = isNumberType ? 'text' : props.type;
    const normalizedInputMode = props.inputMode ?? (isNumberType ? (integer ? 'numeric' : 'decimal') : undefined);
    // Resolve the actual minimum: positive floor takes precedence over `min`; integer+positive means ≥1, decimal keeps min 0 so 0.x stays typeable.
    const positiveFloor = positive ? (integer ? 1 : 0) : undefined;
    const propsMinNum = props.min != null && props.min !== '' ? Number(props.min) : undefined;
    const propsMinValid = propsMinNum !== undefined && Number.isFinite(propsMinNum) ? propsMinNum : undefined;
    const effectiveMin =
      positiveFloor !== undefined && propsMinValid !== undefined
        ? Math.max(positiveFloor, propsMinValid)
        : (propsMinValid ?? positiveFloor);
    const inputRef = React.useRef<HTMLInputElement>(null);
    // Tracks the last raw string typed so intermediate states like "-" or "0." survive the RHF round-trip; must be state so updates re-render and don't revert the controlled input.
    const [rawInput, setRawInput] = React.useState<string>(() =>
      props.defaultValue === undefined ? '' : String(props.defaultValue),
    );
    // Trailing overlay is measured at runtime so the input reserves exactly its width as right padding; re-measures via ResizeObserver.
    const endOverlayRef = React.useRef<HTMLDivElement>(null);
    const [endPadding, setEndPadding] = React.useState<number | undefined>(undefined);

    const assignRef = React.useCallback(
      (node: HTMLInputElement | null) => {
        inputRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    const setInputNumericValue = React.useCallback(
      (delta: 1 | -1) => {
        if (!isNumberType || disabled) return;
        const input = inputRef.current;
        if (!input) return;

        const parsedStep = Number(props.step);
        const step = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1;
        const parsedMax = props.max == null || props.max === '' ? Number.NaN : Number(props.max);
        const current = Number(input.value);
        const baseValue = Number.isFinite(current) ? current : (effectiveMin ?? 0);

        let next = new Decimal(baseValue).plus(new Decimal(step).times(delta));
        if (effectiveMin !== undefined) next = Decimal.max(effectiveMin, next);
        if (Number.isFinite(parsedMax)) next = Decimal.min(parsedMax, next);
        const nextValue = (decimals === undefined ? next : next.toDecimalPlaces(decimals)).toFixed();

        const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
        valueSetter?.call(input, nextValue);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [isNumberType, disabled, effectiveMin, decimals, props.max, props.step],
    );

    // Stops a typed or pasted digit past the decimals the number may have, leaving the text and the cursor as they were
    React.useEffect(() => {
      const input = inputRef.current;
      if (!input || !granted || !isNumberType || decimals === undefined) return;
      const fits = decimals === 0 ? /^[^.]*$/ : new RegExp(`^[^.]*(\\.\\d{0,${decimals}})?$`);
      const guard = (event: InputEvent) => {
        if (event.data === null) return;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        const next = input.value.slice(0, start) + event.data + input.value.slice(end);
        if (!fits.test(next)) event.preventDefault();
      };
      input.addEventListener('beforeinput', guard);
      return () => input.removeEventListener('beforeinput', guard);
    }, [granted, isNumberType, decimals]);

    const handleChange = React.useCallback(
      (event: React.ChangeEvent<HTMLInputElement>) => {
        if (isNumberType) {
          const raw = event.target.value;
          setRawInput(raw);
          const num = raw === '' ? NaN : Number(raw);
          (onChange as unknown as (v: number) => void)?.(num);
        } else {
          onChange?.(event);
        }
      },
      [isNumberType, onChange],
    );

    const handleKeyDown = React.useCallback(
      (event: React.KeyboardEvent<HTMLInputElement>) => {
        props.onKeyDown?.(event);
        if (event.defaultPrevented || !isNumberType || disabled) return;
        if (positive && (event.key === '-' || event.key === 'e')) {
          event.preventDefault();
          return;
        }
        if (integer && (event.key === '.' || event.key === ',' || event.key === 'e')) {
          event.preventDefault();
          return;
        }
        // Block '0' as the first keystroke in integer mode when `positive` (≥1) or `nonZero` is set; decimal mode keeps '0' typeable so the user can start "0.3".
        if (
          (positive || nonZero) &&
          integer &&
          event.key === '0' &&
          (event.currentTarget.value === '' || event.currentTarget.value === '0')
        ) {
          event.preventDefault();
          return;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setInputNumericValue(1);
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          setInputNumericValue(-1);
        }
      },
      [isNumberType, disabled, positive, nonZero, integer, setInputNumericValue, props.onKeyDown],
    );

    // For number fields, prefer the raw typed string when it represents the same value as the stored number, preserving intermediate states like "0.", "1.50", "-".
    let displayValue: TextFieldProps['value'] = props.value;
    // A nullable number (zodNumericField({ nullable: true })) holding null is an empty field
    if (isNumberType && props.value === null) {
      displayValue = rawInput;
    } else if (isNumberType && typeof props.value === 'number') {
      if (Number.isNaN(props.value)) {
        displayValue = rawInput;
      } else if (rawInput !== '' && Number(rawInput) === props.value) {
        displayValue = rawInput;
      }
    }

    // A number field's bounds, in words right after its value ("of 4", "min 2", "2 to 4"); its rules go on the label row
    const parsedMax = props.max != null && props.max !== '' ? Number(props.max) : undefined;
    const maxValid = parsedMax !== undefined && Number.isFinite(parsedMax) ? parsedMax : undefined;
    const bound = isNumberType
      ? boundWords(
          propsMinValid === undefined ? undefined : String(propsMinValid),
          maxValid === undefined ? undefined : String(maxValid),
        )
      : undefined;
    // What the input shows: its value when controlled, else what was typed into it (rawInput starts from its default)
    const shownText =
      props.value !== undefined
        ? displayValue === null || displayValue === undefined
          ? ''
          : String(displayValue)
        : rawInput;
    const outOfBounds = isOutOfBounds(shownText === '' ? undefined : Number(shownText), propsMinValid, maxValid);

    const hasEndContent = isNumberType || !!endAdornment;

    React.useLayoutEffect(() => {
      const node = endOverlayRef.current;
      if (!hasEndContent || !node) {
        setEndPadding(undefined);
        return;
      }
      // Reserve the overlay's width plus a small gap so input text never sits under it.
      const measure = () => setEndPadding(node.offsetWidth + 4);
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      return () => observer.disconnect();
    }, [hasEndContent]);

    // render = role: the role doesn't grant this field, so it doesn't exist for this user
    if (!granted) {
      return null;
    }

    return (
      <Field data-disabled={disabled}>
        {label && (
          <NumberFieldLabelRow {...(isNumberType ? { integer, positive, nonZero } : {})}>
            <FieldLabel required={props.required} htmlFor={fieldId} className={cn(locked && 'items-center gap-1.5')}>
              {locked && <PermissionLockIcon reason={reason} className="size-3.5" />}
              {label}
            </FieldLabel>
          </NumberFieldLabelRow>
        )}

        {withDisabledTip(
          <div className="relative">
            {startAdornment && (
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                {startAdornment}
              </div>
            )}
            <Input
              aria-invalid={!!error}
              ref={assignRef}
              disabled={disabled}
              className={cn(className, startAdornment && 'pl-10')}
              id={fieldId}
              {...props}
              style={{ ...style, paddingRight: endPadding }}
              value={displayValue}
              min={effectiveMin}
              type={normalizedType}
              inputMode={normalizedInputMode}
              onKeyDown={handleKeyDown}
              onChange={handleChange}
            />
            {bound && (
              <BoundAfterValue
                text={shownText || props.placeholder || ''}
                bound={bound}
                outOfBounds={outOfBounds}
                className={cn('text-base md:text-sm', startAdornment ? 'pl-10' : 'pl-3')}
              />
            )}
            {hasEndContent && (
              <div ref={endOverlayRef} className="absolute inset-y-0 right-0 z-10 flex items-center gap-2 pr-2">
                {endAdornment && <div className="flex items-center gap-2">{endAdornment}</div>}
                {isNumberType && !label && <NumberRuleChips integer={integer} positive={positive} nonZero={nonZero} />}
                {isNumberType && (
                  <div className="flex h-7 w-4 flex-col overflow-hidden rounded-sm border border-border bg-card">
                    <button
                      type="button"
                      tabIndex={-1}
                      className="flex h-1/2 items-center justify-center border-b border-border text-muted-foreground hover:bg-accent disabled:opacity-50"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => setInputNumericValue(1)}
                      disabled={disabled}
                      aria-label="Increase value"
                    >
                      <ChevronUp className="size-2.5" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      className="flex h-1/2 items-center justify-center text-muted-foreground hover:bg-accent disabled:opacity-50"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => setInputNumericValue(-1)}
                      disabled={disabled}
                      aria-label="Decrease value"
                    >
                      <ChevronDown className="size-2.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>,
          locked ? lockedTip(gate) : undefined,
          disabled,
          'block w-full',
        )}

        {description && !error && <FieldDescription>{description}</FieldDescription>}
        {error && <FieldError>{error}</FieldError>}
      </Field>
    );
  },
);

TextField.displayName = 'TextField';
