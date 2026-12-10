import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Banknote,
  CalendarDays,
  Database,
  RefreshCw,
  Search,
  Tag,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty.tsx";
import { apiClient, ApiError } from "@/api/client.ts";
import { cn } from "@/lib/utils.ts";
import { ExchangeRateToolbar } from "./_components/ExchangeRateToolbar.tsx";
import {
  ExchangeRateTable,
  formatRate,
  getCurrencyCode,
  getCurrencyFlag,
  getCurrencyName,
  numberValue,
  type ExchangeRate,
} from "./_components/ExchangeRateTable.tsx";

type ExchangeRateResponse = {
  date?: string;
  effectiveDate?: string;
  effectiveTime?: string;
  source?: string;
  rateType?: string;
  rates?: ExchangeRate[];
  data?: ExchangeRate[];
};

const FEATURED_CODES = ["USD", "EUR", "GBP", "SGD"] as const;
const EXCHANGE_RATE_STALE_MS = 15 * 60 * 1000;
const EXCHANGE_RATE_GC_MS = 60 * 60 * 1000;

export default function ExchangeRatesPage() {
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("USD");
  const [amountInput, setAmountInput] = useState("1000");
  const [direction, setDirection] = useState<"toThb" | "fromThb">("toThb");

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["exchange-rates", date],
    queryFn: () =>
      apiClient.get<ExchangeRateResponse | ExchangeRate[]>(
        date ? `/exchange-rate?date=${encodeURIComponent(date)}` : "/exchange-rate",
      ),
    staleTime: EXCHANGE_RATE_STALE_MS,
    gcTime: EXCHANGE_RATE_GC_MS,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 1,
  });

  const response = Array.isArray(data) ? undefined : data;
  const rates = useMemo(
    () => (Array.isArray(data) ? data : data?.rates ?? data?.data ?? []),
    [data],
  );
  const effectiveDate =
    response?.effectiveDate ?? response?.date ?? rates[0]?.effectiveDate ?? (date || "—");
  const source = response?.source ?? rates[0]?.source ?? "—";
  const rateType = response?.rateType ?? rates[0]?.rateType ?? "—";

  const filteredRates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rates;
    return rates.filter((rate) => {
      const code = getCurrencyCode(rate).toLowerCase();
      const name = (getCurrencyName(rate) ?? "").toLowerCase();
      return code.includes(q) || name.includes(q);
    });
  }, [rates, search]);

  const featuredRates = useMemo(() => {
    return FEATURED_CODES.map((code) =>
      rates.find((r) => getCurrencyCode(r) === code),
    ).filter((r): r is ExchangeRate => Boolean(r));
  }, [rates]);

  const activeRate = useMemo(() => {
    if (rates.length === 0) return undefined;
    return rates.find((r) => getCurrencyCode(r) === selectedCurrency) ?? rates[0];
  }, [rates, selectedCurrency]);

  const activeCode = activeRate ? getCurrencyCode(activeRate) : selectedCurrency;
  const unitRateToThb = numberValue(activeRate?.rateToTHB);
  const parsedAmount = numberValue(amountInput);
  const convertedValue =
    parsedAmount !== null && unitRateToThb !== null && unitRateToThb > 0
      ? direction === "toThb"
        ? parsedAmount * unitRateToThb
        : parsedAmount / unitRateToThb
      : null;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Exchange Rates"
        description="Daily FX rates and quick currency converter for reference."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <ExchangeRateToolbar date={date} onDateChange={setDate} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
            Rate date: <strong className="font-medium text-foreground">{effectiveDate}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Database className="size-3.5 text-primary" aria-hidden="true" />
            Source: <strong className="font-medium text-foreground">{source}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Tag className="size-3.5 text-primary" aria-hidden="true" />
            Type: <strong className="font-medium text-foreground">{rateType}</strong>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn("size-3.5", isFetching && "motion-safe:animate-spin")}
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)] xl:items-stretch">
        {/* Featured rates and converter share the first workspace. */}
        <section className="flex flex-col rounded-xl bg-[#0a192f] p-4 sm:p-5 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div>
              <p className="text-sm font-semibold text-white">Featured currencies</p>
              <p className="text-[11px] text-[#94a3b8] mt-0.5">
                Click a currency to select in the converter
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5 xl:flex-1 xl:auto-rows-fr">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="min-h-[88px] rounded-lg bg-white/[0.06] motion-safe:animate-pulse"
                />
              ))}
            </div>
          ) : featuredRates.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2.5 xl:flex-1 xl:auto-rows-fr">
              {featuredRates.map((rate) => {
                const code = getCurrencyCode(rate);
                const flag = getCurrencyFlag(code);
                const name = getCurrencyName(rate);
                const toThb = numberValue(rate.rateToTHB);
                const isSelected = activeCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedCurrency(code)}
                    aria-pressed={isSelected}
                    className={cn(
                      "min-h-[88px] rounded-lg border border-white/[0.07] px-4 py-3 text-left transition-colors motion-safe:duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2dd4bf] cursor-pointer",
                      isSelected
                        ? "bg-white/[0.12] ring-1 ring-[#2dd4bf]/70"
                        : "bg-white/[0.06] hover:bg-white/[0.1]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        {flag && (
                          <img
                            src={flag}
                            alt=""
                            aria-hidden="true"
                            className="h-[18px] w-6 shrink-0 rounded-sm object-cover"
                          />
                        )}
                        <span className="font-mono text-xs font-bold tracking-wide text-white">
                          {code}
                        </span>
                      </span>
                      <span className="text-[11px] text-[#94a3b8] truncate">{name}</span>
                    </div>
                    <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#2dd4bf]">
                      ฿{formatRate(toThb, 4)}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        {/* Quick currency converter */}
        <Card className="min-w-0 border-border/90 shadow-sm">
          <CardHeader className="border-0 pb-0">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ArrowLeftRight className="size-4" />
              </span>
              <div>
                <CardTitle className="text-sm">Quick Converter</CardTitle>
                <CardDescription className="text-xs">
                  Convert amounts using the loaded reference rate
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            <div className="grid grid-cols-2 rounded-lg bg-muted/60 p-1 text-xs">
              <button
                type="button"
                onClick={() => setDirection("toThb")}
                aria-pressed={direction === "toThb"}
                className={cn(
                  "rounded-md py-1.5 font-medium transition-colors cursor-pointer",
                  direction === "toThb"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Foreign → THB
              </button>
              <button
                type="button"
                onClick={() => setDirection("fromThb")}
                aria-pressed={direction === "fromThb"}
                className={cn(
                  "rounded-md py-1.5 font-medium transition-colors cursor-pointer",
                  direction === "fromThb"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                THB → Foreign
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 min-w-0">
                <label
                  htmlFor="fx-currency"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Currency
                </label>
                <select
                  id="fx-currency"
                  value={activeCode}
                  onChange={(e) => setSelectedCurrency(e.target.value)}
                  disabled={rates.length === 0}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs font-medium shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {rates.map((rate, i) => {
                    const code = getCurrencyCode(rate);
                    const name = getCurrencyName(rate);
                    return (
                      <option key={`${code}-${i}`} value={code}>
                        {code}
                        {name ? ` — ${name}` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="fx-amount"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Amount ({direction === "toThb" ? activeCode : "THB"})
                </label>
                <Input
                  id="fx-amount"
                  type="number"
                  min="0"
                  step="any"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-lg border border-primary/15 bg-primary/[0.05] px-4 py-3 text-foreground">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Converted amount
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-primary">
                {convertedValue === null
                  ? "—"
                  : direction === "toThb"
                    ? `฿${formatRate(convertedValue, 2)}`
                    : `${formatRate(convertedValue, 4)} ${activeCode}`}
              </p>
              <p className="mt-2 text-[11px] font-mono tabular-nums text-muted-foreground">
                Reference rate: 1 {activeCode} = {formatRate(unitRateToThb, 6)} THB
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rate table */}
      <Card className="gap-0 overflow-hidden border-border/90 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-[#0b1e36]">
              All exchange rates
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Select a currency to use in the converter
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search currency code or name..."
              aria-label="Search currency code or name"
              className="h-10 pl-9 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-[13px] font-medium">Unable to load exchange rates</p>
              <p className="text-xs text-muted-foreground">
                {error instanceof ApiError
                  ? error.message
                  : "Could not reach the exchange-rate service (the upstream FX endpoint may be temporarily unavailable). Please try again shortly."}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
                {date !== "" && (
                  <Button size="sm" onClick={() => setDate("")}>
                    Latest
                  </Button>
                )}
              </div>
            </div>
          ) : rates.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Banknote />
                </EmptyMedia>
                <EmptyTitle>No exchange rates found</EmptyTitle>
                <EmptyDescription>
                  No rates were returned for the selected date. Try another date.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : filteredRates.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-[13px] font-medium text-muted-foreground">
                No currencies match your search.
              </p>
              <Button size="sm" variant="outline" onClick={() => setSearch("")}>
                Clear search
              </Button>
            </div>
          ) : (
            <ExchangeRateTable
              rates={filteredRates}
              selectedCurrency={activeCode}
              onSelectCurrency={setSelectedCurrency}
            />
          )}
        </CardContent>
      </Card>

      {!isLoading && !isError && rates.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {filteredRates.length} / {rates.length} currencies · For reference only. Verify the applicable rate before processing payments.
        </p>
      )}
    </div>
  );
}
