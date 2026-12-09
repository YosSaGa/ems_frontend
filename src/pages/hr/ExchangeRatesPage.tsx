
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { apiClient, ApiError } from "@/api/client.ts";
import { ExchangeRateToolbar } from "../exchange-rates/_components/ExchangeRateToolbar.tsx";
import { ExchangeRateTable, type ExchangeRate } from "../exchange-rates/_components/ExchangeRateTable.tsx";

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
    queryFn: () => apiClient.get<ExchangeRateResponse | ExchangeRate[]>(`/exchange-rate?date=${encodeURIComponent(date)}`),
  });

  const response = Array.isArray(data) ? undefined : data;
  const rates = Array.isArray(data) ? data : data?.rates ?? data?.data ?? [];
  const effectiveDate = response?.effectiveDate ?? response?.date ?? date;
  const source = response?.source ?? rates[0]?.source ?? "SCB";
  const rateType = response?.rateType ?? rates[0]?.rateType ?? "sellNotes";

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 md:p-8">
      <PageHeader
        title="Exchange Rates"
        description="Daily foreign exchange rates for company reference and purchasing transactions."
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      <ExchangeRateToolbar date={date} onDateChange={setDate} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Effective Date</p>
            <p className="mt-2 flex items-center gap-2 text-xl font-semibold">
              <CalendarDays className="h-5 w-5 text-muted-foreground" />
              {effectiveDate}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Data Source</p>
            <p className="mt-2 text-xl font-semibold">{source}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Rate Type</p>
            <p className="mt-2 text-xl font-semibold">{rateType}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load exchange rates</ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError ? error.message : "Check your connection and make sure ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : rates.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-medium">No exchange rates found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                No rates were returned for the selected date. Try another date.
              </p>
            </div>
          ) : (
            <ExchangeRateTable rates={rates} />
          )}
        </CardContent>
      </Card>

      {!isLoading && !isError && rates.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {rates.length} currencies · Rates are for reference only. Verify the applicable rate before processing payments.
        </p>
      )}
    </div>
  );
}
