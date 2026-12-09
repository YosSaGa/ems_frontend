import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";

export type ExchangeRate = {
  currency?: string;
  currencyCode?: string;
  code?: string;
  currencyName?: string;
  name?: string;
  rateToTHB?: number | string;
  inverseRate?: number | string;
  displayDenomination?: number | string | null;
  source?: string;
  rateType?: string;
};

type ExchangeRateTableProps = {
  rates: ExchangeRate[];
};

function numberValue(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatRate(value: number | null, maximumFractionDigits = 6): string {
  if (value === null) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
}

function getCurrencyCode(rate: ExchangeRate): string {
  return rate.currencyCode ?? rate.currency ?? rate.code ?? "—";
}

function getCurrencyName(rate: ExchangeRate): string | null {
  const code = getCurrencyCode(rate);
  const name = rate.currencyName ?? rate.name;
  return name && name !== code ? name : null;
}

export function ExchangeRateTable({ rates }: ExchangeRateTableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent border-b bg-muted/40">
            <TableHead className="h-10 px-4 text-xs font-medium text-muted-foreground">
              Currency
            </TableHead>
            <TableHead className="h-10 px-4 text-right text-xs font-medium text-muted-foreground">
              Rate to THB
            </TableHead>
            <TableHead className="h-10 px-4 text-right text-xs font-medium text-muted-foreground">
              THB / unit
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rates.map((rate, index) => {
            const denomination = numberValue(rate.displayDenomination) ?? 1;
            const normalizedRate = numberValue(rate.rateToTHB);
            const displayedRate =
              normalizedRate === null ? null : normalizedRate * denomination;
            const inverseRate = numberValue(rate.inverseRate);
            const code = getCurrencyCode(rate);
            const name = getCurrencyName(rate);

            return (
              <TableRow
                key={`${code}-${index}`}
                className="h-11 border-b border-border/40 hover:bg-muted/30 transition-colors"
              >
                <TableCell className="px-4 py-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-medium tabular-nums">
                      {code}
                    </span>
                    {name && (
                      <span className="text-xs text-muted-foreground truncate">
                        {name}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-4 py-2 text-right font-mono text-sm tabular-nums">
                  {formatRate(displayedRate)}
                </TableCell>
                <TableCell className="px-4 py-2 text-right font-mono text-sm tabular-nums text-muted-foreground">
                  {formatRate(inverseRate, 8)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}