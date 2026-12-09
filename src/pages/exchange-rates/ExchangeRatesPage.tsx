import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { apiClient, ApiError } from "@/api/client.ts";
import { ExchangeRateToolbar } from "./_components/ExchangeRateToolbar.tsx";
import {
  ExchangeRateTable,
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

function getToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function ExchangeRatesPage() {
  const [date, setDate] = useState(getToday());

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["exchange-rates", date],
    queryFn: () =>
      apiClient.get<ExchangeRateResponse | ExchangeRate[]>(
        `/exchange-rate?date=${encodeURIComponent(date)}`
      ),
  });

  const response = Array.isArray(data) ? undefined : data;
  const rates = Array.isArray(data) ? data : data?.rates ?? data?.data ?? [];
  const effectiveDate = response?.effectiveDate ?? response?.date ?? date;
  const source = response?.source ?? rates[0]?.source ?? "—";

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Exchange Rates
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Daily FX rates for reference
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="gap-2"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Toolbar + meta */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ExchangeRateToolbar date={date} onDateChange={setDate} />

        {!isLoading && !isError && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>
              Reference{" "}
              <span className="font-medium text-foreground">
                {effectiveDate}
              </span>
            </span>
            <span className="text-border">·</span>
            <span>
              Source{" "}
              <span className="font-medium text-foreground">{source}</span>
            </span>
            {rates.length > 0 && (
              <>
                <span className="text-border">·</span>
                <span className="tabular-nums">{rates.length} currencies</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Table card */}
      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-md" />
            ))}
          </div>
        ) : isError ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium">Unable to load rates</p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {error instanceof ApiError
                ? error.message
                : "Check your connection and make sure the backend is running."}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => refetch()}
              className="mt-4"
            >
              Try again
            </Button>
          </div>
        ) : rates.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium">No rates for this date</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try selecting another date.
            </p>
          </div>
        ) : (
          <ExchangeRateTable rates={rates} />
        )}
      </section>

      {!isLoading && !isError && rates.length > 0 && (
        <p className="text-xs text-muted-foreground">
          For reference only. Verify the applicable rate before processing
          payments.
        </p>
      )}
    </main>
  );
}