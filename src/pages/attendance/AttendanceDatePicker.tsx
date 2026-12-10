import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Calendar } from "@/components/ui/calendar.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";

function localDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  const result = new Date(0);
  result.setFullYear(year, month - 1, day);
  result.setHours(12, 0, 0, 0);
  return result;
}

function dateString(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function AttendanceDatePicker({ value, today, onChange, lang, id }: { value: string; today: string; onChange: (value: string) => void; lang: "th" | "en"; id: string }) {
  const [open, setOpen] = useState(false);
  const selected = localDate(value);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button id={id} type="button" variant="outline" className="h-10 w-44 justify-between font-normal tabular-nums" aria-label={`${lang === "th" ? "วันที่ทำงาน" : "Work date"}: ${value}`}><span>{value}</span><CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" /></Button></PopoverTrigger>
    <PopoverContent align="start" sideOffset={8} className="w-auto max-w-[calc(100vw-2rem)] rounded-xl p-0 shadow-xl">
      <Calendar mode="single" locale={lang} selected={selected} defaultMonth={selected} todayDate={localDate(today)} onSelect={(date) => { if (date && date.getFullYear() >= 1 && date.getFullYear() <= 9999) onChange(dateString(date)); setOpen(false); }} className="border-0 bg-card" />
    </PopoverContent>
  </Popover>;
}
