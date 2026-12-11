import { ChevronDown, ChevronDownIcon, ChevronUp, X } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { Input } from '../../../shadcn/shadcnInput';
import { Popover, PopoverContent, PopoverTrigger } from '../../../shadcn/shadcnPopover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shadcn/shadcnSelect';
import { cn } from '../../../shadcn/utils';
import type { FilterCondition, FilterOperator, NumberOperator, StringOperator } from '../../types/conditions';
import { Button } from '../Button';
import { CONTEXT_ANCHOR_CLASS, ContextAnchorText, type FilterMode } from '../Select/contextAnchor';

interface ValueFilterBaseProps {
  name: string;
  label: string;
  fieldType: 'string' | 'number';
  /** `filter` (default) is an applied filter chip; `context` is a DataTable context-bar selector — label and condition
   * in a quiet outlined trigger. */
  mode?: FilterMode;
  loading?: boolean;
  /** Shown in the context trigger while no condition is applied */
  placeholder?: string;
  className?: string;
}

// `clearable` (independent of `mode`, default `true`) decides whether the filter can be empty: a non-clearable one
// always holds a condition, so `value` is required and `onChange` never receives `null`. `onChange` fires only on Save
// (or Enter) and on clear, never per keystroke.
export type ValueFilterProps = ValueFilterBaseProps &
  (
    | {
        clearable?: true;
        value?: FilterCondition | null;
        onChange?: (value: FilterCondition | null | undefined) => void;
      }
    | { clearable: false; value: FilterCondition; onChange?: (value: FilterCondition) => void }
  );

export interface OperatorOption {
  value: FilterOperator;
  label: string;
}

const STRING_OPERATORS: OperatorOption[] = [
  { value: 'contains', label: 'contains' },
  { value: 'notContains', label: "doesn't contain" },
  { value: 'equals', label: 'equals' },
  { value: 'notEquals', label: 'not equals' },
];

// The comparisons a number filter offers; CurrencyFieldFilter offers the same for an amount
export const NUMBER_OPERATORS: OperatorOption[] = [
  { value: 'equals', label: '=' },
  { value: 'notEquals', label: '\u2260' },
  { value: 'gt', label: '>' },
  { value: 'gte', label: '\u2265' },
  { value: 'lt', label: '<' },
  { value: 'lte', label: '\u2264' },
];

const DEFAULT_STRING_OPERATOR: StringOperator = 'contains';
const DEFAULT_NUMBER_OPERATOR: NumberOperator = 'equals';

// Resolves the display label for an operator given the field type
function getOperatorLabel(operator: FilterOperator, fieldType: 'string' | 'number'): string {
  const options = fieldType === 'string' ? STRING_OPERATORS : NUMBER_OPERATORS;
  return options.find((o) => o.value === operator)?.label ?? operator;
}

// Compact filter chip with operator/value popover for building filter conditions
export const ValueFilter: React.FC<ValueFilterProps> = ({
  name,
  label,
  fieldType,
  value,
  onChange: onChangeProp,
  mode = 'filter',
  loading = false,
  clearable = true,
  placeholder,
  className,
}) => {
  const popoverId = useId();
  // null is only sent from the clear actions, which render only when clearable
  const onChange = onChangeProp as ((value: FilterCondition | null) => void) | undefined;
  const [open, setOpen] = useState(false);
  const [draftOperator, setDraftOperator] = useState<FilterOperator>(
    value?.operator ?? (fieldType === 'string' ? DEFAULT_STRING_OPERATOR : DEFAULT_NUMBER_OPERATOR),
  );
  const [draftValue, setDraftValue] = useState<string>(value?.value !== undefined ? String(value.value) : '');

  // Sync draft state when the external value changes while popover is closed
  useEffect(() => {
    if (!open) {
      setDraftOperator(value?.operator ?? (fieldType === 'string' ? DEFAULT_STRING_OPERATOR : DEFAULT_NUMBER_OPERATOR));
      setDraftValue(value?.value !== undefined ? String(value.value) : '');
    }
  }, [value, fieldType, open]);

  // Commits the draft filter condition to the parent
  const handleApply = useCallback(() => {
    if (draftValue.trim() === '') return;

    const parsedValue = fieldType === 'number' ? Number(draftValue) : draftValue;
    if (fieldType === 'number' && Number.isNaN(parsedValue)) return;

    onChange?.({ field: name, operator: draftOperator, value: parsedValue });
    setOpen(false);
  }, [draftValue, draftOperator, name, fieldType, onChange]);

  // Clears the filter condition
  const handleClear = useCallback(() => {
    onChange?.(null);
    setDraftOperator(fieldType === 'string' ? DEFAULT_STRING_OPERATOR : DEFAULT_NUMBER_OPERATOR);
    setDraftValue('');
    setOpen(false);
  }, [onChange, fieldType]);

  // Clears inline from the chip without opening the popover
  const handleInlineClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      handleClear();
    },
    [handleClear],
  );

  if (!name) {
    return (
      <span className="inline-flex items-center rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-xs text-destructive-ink">
        ValueFilter: missing required `name` prop
      </span>
    );
  }

  const operators = fieldType === 'string' ? STRING_OPERATORS : NUMBER_OPERATORS;
  const hasValue = value != null;
  const isContext = mode === 'context';
  const canClear = clearable && hasValue;
  const valueText = hasValue ? `${getOperatorLabel(value.operator, fieldType)} ${value.value}` : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-controls={popoverId}
          aria-expanded={open}
          className={cn(
            isContext
              ? CONTEXT_ANCHOR_CLASS
              : 'inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm whitespace-nowrap shadow-xs outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50',
            !isContext &&
              (hasValue
                ? 'border-primary/40 bg-primary/10 text-primary-ink hover:bg-primary/15 dark:bg-primary/15 dark:hover:bg-primary/20'
                : 'border-input bg-transparent hover:bg-accent hover:text-accent-foreground'),
            className,
          )}
        >
          {isContext ? (
            <ContextAnchorText loading={loading} label={label} value={valueText} placeholder={placeholder} />
          ) : (
            <span className="truncate">{valueText ? `${label}: ${valueText}` : label}</span>
          )}
          {canClear ? (
            <X className="size-3.5 shrink-0 opacity-70 hover:opacity-100" onClick={handleInlineClear} />
          ) : (
            <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent id={popoverId} className="w-[280px] p-0" align="start">
        <div className="flex items-center gap-1.5 border-b bg-muted/30 px-3 h-[42px]">
          <span className="text-sm text-muted-foreground">{label}</span>
          <Select value={draftOperator} onValueChange={(v) => setDraftOperator(v as FilterOperator)}>
            <SelectTrigger className="h-auto w-auto gap-1 border-0 bg-transparent p-0 shadow-none text-sm font-medium text-foreground focus-visible:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {operators.map((op) => (
                <SelectItem key={op.value} value={op.value}>
                  {op.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-3 px-4 py-4">
          <div className="relative">
            <Input
              type="text"
              inputMode={fieldType === 'number' ? 'decimal' : undefined}
              pattern={fieldType === 'number' ? '^[0-9]*\\.?[0-9]*$' : undefined}
              placeholder={`Enter ${label.toLowerCase()}...`}
              value={draftValue}
              className={fieldType === 'number' ? 'pr-8' : undefined}
              onChange={(e) => {
                if (fieldType === 'number') {
                  const filtered = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                  setDraftValue(filtered);
                } else {
                  setDraftValue(e.target.value);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApply();
                  return;
                }
                if (fieldType === 'number') {
                  if (e.key === '-' || e.key === 'e') {
                    e.preventDefault();
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setDraftValue((v) => String(Math.max(0, (Number.isFinite(Number(v)) ? Number(v) : 0) + 1)));
                    return;
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setDraftValue((v) => String(Math.max(0, (Number.isFinite(Number(v)) ? Number(v) : 0) - 1)));
                  }
                }
              }}
            />
            {fieldType === 'number' && (
              <div className="absolute inset-y-0 right-1.5 flex items-center">
                <div className="flex h-7 w-4 flex-col overflow-hidden rounded-sm border border-border bg-card">
                  <button
                    type="button"
                    tabIndex={-1}
                    className="flex h-1/2 items-center justify-center border-b border-border text-muted-foreground hover:bg-accent"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      setDraftValue((v) => String(Math.max(0, (Number.isFinite(Number(v)) ? Number(v) : 0) + 1)))
                    }
                    aria-label="Increase value"
                  >
                    <ChevronUp className="size-2.5" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="flex h-1/2 items-center justify-center text-muted-foreground hover:bg-accent"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() =>
                      setDraftValue((v) => String(Math.max(0, (Number.isFinite(Number(v)) ? Number(v) : 0) - 1)))
                    }
                    aria-label="Decrease value"
                  >
                    <ChevronDown className="size-2.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {clearable && (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button size="sm" onClick={handleApply} disabled={draftValue.trim() === ''}>
              Save
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

ValueFilter.displayName = 'ValueFilter';
