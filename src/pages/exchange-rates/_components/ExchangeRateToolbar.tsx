import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";

function bangkokToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftDate(isoDate: string, days: number): string {
  const base = isoDate || bangkokToday();
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function ExchangeRateToolbar({
  date,
  onDateChange,
}: {
  date: string;
  onDateChange: (date: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label
        htmlFor="exchange-rate-date"
        className="text-xs font-medium text-muted-foreground mr-1"
      >
        Select date
      </label>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Previous day"
        onClick={() => onDateChange(shiftDate(date, -1))}
      >
        <ChevronLeft className="size-3.5" aria-hidden="true" />
      </Button>
      <Input
        id="exchange-rate-date"
        type="date"
        value={date}
        aria-label={`Select date: ${date || "Latest"}`}
        onChange={(e) => onDateChange(e.target.value)}
        className="h-9 w-40 bg-card font-normal tabular-nums"
      />
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Next day"
        onClick={() => onDateChange(shiftDate(date, 1))}
      >
        <ChevronRight className="size-3.5" aria-hidden="true" />
      </Button>
      {date !== "" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onDateChange("")}
        >
          Latest
        </Button>
      )}
    </div>
  );
}
