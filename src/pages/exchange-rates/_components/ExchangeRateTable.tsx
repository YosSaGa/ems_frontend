import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import { cn } from "@/lib/utils.ts";
import usFlag from "@/assets/flags/us.svg";
import euFlag from "@/assets/flags/eu.svg";
import gbFlag from "@/assets/flags/gb.svg";
import jpFlag from "@/assets/flags/jp.svg";
import sgFlag from "@/assets/flags/sg.svg";
import hkFlag from "@/assets/flags/hk.svg";
import bnFlag from "@/assets/flags/bn.svg";
import auFlag from "@/assets/flags/au.svg";
import caFlag from "@/assets/flags/ca.svg";
import chFlag from "@/assets/flags/ch.svg";
import cnFlag from "@/assets/flags/cn.svg";
import krFlag from "@/assets/flags/kr.svg";
import nzFlag from "@/assets/flags/nz.svg";
import saFlag from "@/assets/flags/sa.svg";
import twFlag from "@/assets/flags/tw.svg";
import zaFlag from "@/assets/flags/za.svg";
import aeFlag from "@/assets/flags/ae.svg";

const CURRENCY_FLAGS: Record<string, string> = {
  USD: usFlag,
  EUR: euFlag,
  GBP: gbFlag,
  JPY: jpFlag,
  SGD: sgFlag,
  HKD: hkFlag,
  BND: bnFlag,
  AUD: auFlag,
  CAD: caFlag,
  CHF: chFlag,
  CNY: cnFlag,
  KRW: krFlag,
  NZD: nzFlag,
  SAR: saFlag,
  TWD: twFlag,
  ZAR: zaFlag,
  AED: aeFlag,
};

export function getCurrencyFlag(code: string): string | undefined {
  return CURRENCY_FLAGS[code.trim().toUpperCase().replace(/\*+$/, "")];
}

export type ExchangeRate = {
  currency?: string;
  currencyCode?: string;
  code?: string;
  currencyName?: string;
  name?: string;
  country?: string;
  rateToTHB?: number | string;
  inverseRate?: number | string;
  displayDenomination?: number | string | null;
  denomination?: number | string | null;
  effectiveDate?: string;
  effectiveTime?: string;
  source?: string;
  rateType?: string;
};

export function numberValue(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatRate(value: number | null, maximumFractionDigits = 6): string {
  if (value === null) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
}

export function getCurrencyCode(rate: ExchangeRate): string {
  return rate.currencyCode ?? rate.currency ?? rate.code ?? "—";
}

export function getCurrencyName(rate: ExchangeRate): string | null {
  const code = getCurrencyCode(rate);
  const name = rate.currencyName ?? rate.name ?? rate.country;
  return name && name !== code ? name : null;
}

export function ExchangeRateTable({
  rates,
  selectedCurrency,
  onSelectCurrency,
}: {
  rates: ExchangeRate[];
  selectedCurrency?: string;
  onSelectCurrency?: (code: string) => void;
}) {
  return (
    <div className="w-full overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Currency</TableHead>
            <TableHead className="text-right">Currency amount → THB</TableHead>
            <TableHead className="text-right">THB → Currency</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rates.map((rate, index) => {
            const denomination = numberValue(rate.displayDenomination ?? rate.denomination) ?? 1;
            const normalizedRate = numberValue(rate.rateToTHB);
            const displayedRate = normalizedRate === null ? null : normalizedRate * denomination;
            const inverseRate = numberValue(rate.inverseRate);
            const code = getCurrencyCode(rate);
            const flag = getCurrencyFlag(code);
            const name = getCurrencyName(rate);
            const isSelected = selectedCurrency === code;

            return (
              <TableRow
                key={`${code}-${index}`}
                onClick={onSelectCurrency ? () => onSelectCurrency(code) : undefined}
                className={cn(
                  onSelectCurrency && "cursor-pointer transition-colors",
                  isSelected ? "bg-primary/[0.06] hover:bg-primary/[0.09]" : "hover:bg-[#f8fafc]",
                )}
              >
                <TableCell className="py-2.5">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectCurrency?.(code);
                    }}
                    disabled={!onSelectCurrency}
                    aria-pressed={isSelected}
                    className="flex items-center gap-3 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-default"
                  >
                    {flag ? (
                      <img
                        src={flag}
                        alt=""
                        aria-hidden="true"
                        className="h-6 w-8 shrink-0 rounded-sm object-cover ring-1 ring-black/10"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted font-mono text-xs font-bold text-muted-foreground"
                      >
                        {code.slice(0, 3)}
                      </span>
                    )}
                    <span className="flex flex-col gap-0.5 min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#0b1e36]">
                          {code}
                        </span>
                        {denomination > 1 && (
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            ×{denomination}
                          </span>
                        )}
                      </span>
                      {name && (
                        <span className="text-xs text-muted-foreground truncate">{name}</span>
                      )}
                    </span>
                  </button>
                </TableCell>
                <TableCell className="py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-[#0b1e36]">
                  {formatRate(displayedRate)}
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {denomination} {code}
                  </span>
                </TableCell>
                <TableCell className="py-2.5 text-right font-mono text-sm tabular-nums text-muted-foreground">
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
