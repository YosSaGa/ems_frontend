import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Calendar } from "@/components/ui/calendar.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";

function localDate(year: number, month: number, day: number): Date {
  const result = new Date(0);
  result.setFullYear(year, month - 1, day);
  result.setHours(12, 0, 0, 0);
  return result;
}

function bangkokTodayDate(): Date {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month, day] = iso.split("-").map(Number);
  return localDate(year, month, day);
}

function formatMonthValue(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function MonthPicker({
  value,
  onChange,
  lang,
  id,
  minYear = 1,
}: {
  value: string;
  onChange: (month: string) => void;
  lang: string;
  id: string;
  minYear?: number;
}) {
  const [open, setOpen] = useState(false);
  const selectedYear = Number(value.slice(0, 4));
  const selectedMonth = Number(value.slice(5, 7));
  const [viewedMonth, setViewedMonth] = useState<Date>(() => localDate(selectedYear, selectedMonth, 1));
  const th = lang === "th";
  const locale = th ? "th-TH-u-ca-gregory" : "en-GB";
  const monthName = (index: number, style: "short" | "long") =>
    new Intl.DateTimeFormat(locale, { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2020, index, 1)));
  const viewedLabel = `${monthName(viewedMonth.getMonth(), "long")} ${viewedMonth.getFullYear()}`;
  const viewedValid = viewedMonth.getFullYear() >= minYear && viewedMonth.getFullYear() <= 9999;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setViewedMonth(localDate(selectedYear, selectedMonth, 1));
      }}
    >
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className="h-11 w-full justify-between font-normal">
          <span>
            {monthName(selectedMonth - 1, "long")} {value.slice(0, 4)}
          </span>
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="w-auto max-w-[calc(100vw-2rem)] rounded-xl p-0 shadow-xl overflow-hidden">
        <Calendar
          mode="single"
          locale={th ? "th" : "en"}
          month={viewedMonth}
          onMonthChange={setViewedMonth}
          selected={localDate(selectedYear, selectedMonth, 1)}
          todayDate={bangkokTodayDate()}
          disabled={(d) => d.getFullYear() < minYear || d.getFullYear() > 9999}
          onSelect={(date) => {
            if (!date || date.getFullYear() < minYear || date.getFullYear() > 9999) return;
            onChange(formatMonthValue(date));
            setOpen(false);
          }}
          className="border-0 bg-card"
        />
        <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-muted/20 px-3 py-2">
          <span className="text-xs text-muted-foreground truncate">{viewedLabel}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!viewedValid}
            onClick={() => {
              onChange(formatMonthValue(viewedMonth));
              setOpen(false);
            }}
          >
            {th ? `เลือกเดือนนี้` : `Select month`}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
