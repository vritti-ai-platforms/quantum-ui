// Cell components that wrap useFormatters so DataTable rows share DetailField's locale/timezone/currency formatting

import type { Address } from '@vritti/country-rules/address';
import type React from 'react';
import { useFormatters } from '../../../hooks/useFormatters';
import { cn } from '../../../utils/cn';
import type { CurrencyAmount } from '../../../utils/format';

export interface StringCellProps {
  value: React.ReactNode;
  mono?: boolean;
  className?: string;
}

// Long text wraps and stops at two lines with an ellipsis; a className can replace that (line-clamp-1 for one line)
export const StringCell: React.FC<StringCellProps> = ({ value, mono, className }) => {
  const fmt = useFormatters();
  const { primary } = fmt.string(value);
  return <span className={cn('line-clamp-2 break-words', mono && 'font-mono', className)}>{primary}</span>;
};

export interface NumberCellProps {
  value: number | string | null | undefined;
  fractionDigits?: number;
  className?: string;
}

export const NumberCell: React.FC<NumberCellProps> = ({ value, fractionDigits, className }) => {
  const fmt = useFormatters();
  const { primary } = fmt.number(value, { fractionDigits });
  return <span className={['font-mono', className].filter(Boolean).join(' ')}>{primary}</span>;
};

export interface CurrencyCellProps {
  value: CurrencyAmount | null | undefined;
  exchangeRate?: number | null;
  className?: string;
}

// The amount, with the workspace-currency equivalent on its own muted line when it is converted
export const CurrencyCell: React.FC<CurrencyCellProps> = ({ value, exchangeRate, className }) => {
  const fmt = useFormatters();
  const { primary, secondary } = fmt.currency(value, { exchangeRate });
  return (
    <span className={['inline-flex flex-col font-mono', className].filter(Boolean).join(' ')}>
      {primary}
      {secondary && <span className="text-xs text-muted-foreground">{secondary}</span>}
    </span>
  );
};

export interface DateCellProps {
  value: string | null | undefined;
  className?: string;
}

export const DateCell: React.FC<DateCellProps> = ({ value, className }) => {
  const fmt = useFormatters();
  const { primary } = fmt.date(value);
  return <span className={className}>{primary}</span>;
};

export interface DateTimeCellProps {
  value: string | null | undefined;
  timeZone?: string;
  className?: string;
}

export const DateTimeCell: React.FC<DateTimeCellProps> = ({ value, timeZone, className }) => {
  const fmt = useFormatters();
  const { primary } = fmt.dateTime(value, { timeZone });
  return <span className={className}>{primary}</span>;
};

export interface AddressCellProps {
  value: Address | null | undefined;
  className?: string;
}

// An address in two lines, as on a postal label: its street, then its locality and country quieter; the whole address on
// one line as the cell's title
export const AddressCell: React.FC<AddressCellProps> = ({ value, className }) => {
  const fmt = useFormatters();
  if (!value) return <span className={className}>—</span>;
  const { rows, country, text } = fmt.addressRows(value);
  const street = rows.filter((row) => row.kind === 'street').map((row) => row.text);
  const locality = [...rows.filter((row) => row.kind === 'locality').map((row) => row.text), country];
  return (
    <span className={cn('flex min-w-0 flex-col', className)} title={text.split('\n').join(', ')}>
      <span className="line-clamp-1 break-words">{street.join(', ')}</span>
      <span className="line-clamp-1 break-words text-xs text-muted-foreground tabular-nums">{locality.join(', ')}</span>
    </span>
  );
};
