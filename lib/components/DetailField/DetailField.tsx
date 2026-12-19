import type { Address } from '@vritti/country-rules/address';
import type React from 'react';
import { type Formatters, useFormatters } from '../../hooks/useFormatters';
import { cn } from '../../utils/cn';
import type { CurrencyAmount } from '../../utils/format';
import { CopyButton } from '../CopyButton';
import { Skeleton } from '../Skeleton';

export type DetailFieldType = 'string' | 'number' | 'currency' | 'date' | 'dateTime' | 'address';

export type { CurrencyAmount };

interface DetailFieldBase {
  label: React.ReactNode;
  className?: string;
  loading?: boolean;
}

interface DetailFieldStringProps extends DetailFieldBase {
  type: 'string';
  value: React.ReactNode;
  mono?: boolean;
}

interface DetailFieldNumberProps extends DetailFieldBase {
  type: 'number';
  value: number | string | null | undefined;
  fractionDigits?: number;
}

interface DetailFieldCurrencyProps extends DetailFieldBase {
  type: 'currency';
  value: CurrencyAmount | null | undefined;
  exchangeRate?: number | null;
}

interface DetailFieldDateProps extends DetailFieldBase {
  type: 'date';
  value: string | null | undefined;
}

interface DetailFieldDateTimeProps extends DetailFieldBase {
  type: 'dateTime';
  value: string | null | undefined;
  timeZone?: string;
}

interface DetailFieldAddressProps extends DetailFieldBase {
  type: 'address';
  value: Address | null | undefined;
}

export type DetailFieldProps =
  | DetailFieldStringProps
  | DetailFieldNumberProps
  | DetailFieldCurrencyProps
  | DetailFieldDateProps
  | DetailFieldDateTimeProps
  | DetailFieldAddressProps;

interface DetailAddressProps {
  label: React.ReactNode;
  value: Address | null | undefined;
  className?: string;
  fmt: Formatters;
}

// An address read like a postal label: its street lines in the value's voice, the locality and country after them in a
// quieter one, in the country's own order; the whole address copies from the label row
const DetailAddress: React.FC<DetailAddressProps> = ({ label, value, className, fmt }) => {
  if (!value) {
    return (
      <div className={className}>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-medium">—</p>
      </div>
    );
  }

  const { rows, country, text } = fmt.addressRows(value);
  const last = rows[rows.length - 1];
  const countryInline = last?.kind === 'locality';

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <CopyButton value={text} label="Copy address" className="-my-0.5" />
      </div>
      <address className="mt-1 not-italic">
        {rows.map((row) =>
          row.kind === 'street' ? (
            <span key={`street-${row.text}`} className="block break-words font-medium">
              {row.text}
            </span>
          ) : (
            <span
              key={`locality-${row.text}`}
              className="mt-0.5 block break-words text-sm text-muted-foreground tabular-nums"
            >
              {row.text}
              {countryInline && row === last && (
                <>
                  <span aria-hidden className="px-1.5 text-muted-foreground/50">
                    ·
                  </span>
                  <span className="sr-only">, </span>
                  {country}
                </>
              )}
            </span>
          ),
        )}
        {!countryInline && <span className="mt-0.5 block text-sm text-muted-foreground">{country}</span>}
      </address>
    </div>
  );
};

export const DetailField: React.FC<DetailFieldProps> = (props) => {
  const { label, className, loading } = props;
  const fmt = useFormatters();

  if (loading) {
    return (
      <div className={className}>
        <p className="text-sm text-muted-foreground">{label}</p>
        <Skeleton className="mt-1 h-5 w-32" />
      </div>
    );
  }

  if (props.type === 'address') {
    return <DetailAddress label={label} value={props.value} className={className} fmt={fmt} />;
  }

  let primary: React.ReactNode;
  let secondary: string | undefined;
  let isMono = false;

  switch (props.type) {
    case 'string': {
      ({ primary, secondary } = fmt.string(props.value));
      isMono = !!props.mono;
      break;
    }
    case 'number': {
      ({ primary, secondary } = fmt.number(props.value, { fractionDigits: props.fractionDigits }));
      isMono = true;
      break;
    }
    case 'currency': {
      ({ primary, secondary } = fmt.currency(props.value, { exchangeRate: props.exchangeRate }));
      isMono = true;
      break;
    }
    case 'date': {
      ({ primary, secondary } = fmt.date(props.value));
      break;
    }
    case 'dateTime': {
      ({ primary, secondary } = fmt.dateTime(props.value, { timeZone: props.timeZone }));
      break;
    }
  }

  return (
    <div className={className}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className={cn('mt-1 font-medium', isMono && 'font-mono')}>{primary}</div>
      {secondary && <p className="mt-1 text-xs text-muted-foreground">{secondary}</p>}
    </div>
  );
};
