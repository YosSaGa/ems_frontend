import { Button } from "@/components/ui/button.tsx";

export function RefreshStatus({
  updatedAt,
  isFetching,
  failed,
  onRefresh,
}: {
  updatedAt: number;
  isFetching: boolean;
  failed: boolean;
  onRefresh: () => void;
}) {
  const time = updatedAt
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Bangkok",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(updatedAt)
    : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span role={failed ? "alert" : undefined}>
        {failed
          ? "Refresh failed; showing the last available data."
          : isFetching
            ? "Refreshing..."
            : "Refreshes every 15 seconds"}
        {time && ` · Last updated ${time}`}
      </span>
      <Button type="button" variant="outline" size="sm" disabled={isFetching} onClick={onRefresh}>
        Refresh
      </Button>
    </div>
  );
}
