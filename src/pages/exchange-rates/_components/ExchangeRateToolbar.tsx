import { Input } from "@/components/ui/input.tsx";

type ExchangeRateToolbarProps = {
  date: string;
  onDateChange: (date: string) => void;
};

export function ExchangeRateToolbar({
  date,
  onDateChange,
}: ExchangeRateToolbarProps) {
  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="exchange-rate-date"
        className="whitespace-nowrap text-sm text-muted-foreground"
      >
        Date
      </label>
      <Input
        id="exchange-rate-date"
        type="date"
        value={date}
        onChange={(e) => {
          if (e.target.value) onDateChange(e.target.value);
        }}
        className="h-9 w-[160px]"
      />
    </div>
  );
}