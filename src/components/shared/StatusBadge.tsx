import { Badge } from "@/components/ui/badge.tsx";
import { cn } from "@/lib/utils.ts";

// A shared status-to-color mapping so "issued" always looks like "issued"
// everywhere in the app, rather than each page inventing its own palette.
const TONE: Record<string, string> = {
  // job parts
  planned: "bg-muted text-muted-foreground border-transparent",
  requested: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  issued: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-transparent",
  used: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-transparent",
  returned: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-transparent",
  cancelled: "bg-destructive/10 text-destructive border-transparent",
  // items
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-transparent",
  inactive: "bg-muted text-muted-foreground border-transparent",
  // stock movements
  receipt: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-transparent",
  issue: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-transparent",
  return: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  adjustment: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-transparent",
  // work sessions / payroll periods / payroll records (§31)
  draft: "bg-muted text-muted-foreground border-transparent",
  calculating: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  calculated: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-transparent",
  reviewed: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-transparent",
  approved: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-transparent",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-transparent",
  // [v39 -- reference-exact restyle] "completed" now uses the exact
  // status-color system's token (was generic Tailwind emerald-500) --
  // this key is shared across work sessions/payroll/work orders, and a
  // "completed" Work Order badge now matches the Dashboard's own
  // ProportionBar/status-list pixel-for-pixel, not just "close enough."
  completed: "bg-status-completed-tint text-status-completed border-transparent",
  // work orders (Project -> Work Order -> Schedule workflow)
  billable: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-transparent",
  non_billable: "bg-muted text-muted-foreground border-transparent",
  // [Dashboard color-system consistency, v38/v39] work_orders.status had no
  // entries at all for open/in_progress/on_hold -- StatusBadge fell back to
  // an uncolored default badge for them, while the Dashboard's own
  // ProportionBar/status list used real colors for the exact same
  // statuses. This was the concrete "On Hold looks different in the chart
  // vs. the badge" bug. Now use the same exact status-color tokens
  // (v39 -- were Tailwind violet-500/`--supporting` approximations) as
  // every other status-colored element on the Dashboard.
  open: "bg-status-notstarted-tint text-muted-foreground border-transparent",
  in_progress: "bg-status-progress-tint text-status-progress border-transparent",
  on_hold: "bg-status-hold-tint text-status-hold border-transparent",
  // attendance checkout_type (forgot-to-clock-out handling)
  auto_adjusted: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-transparent",
};

export function StatusBadge({ value, className }: { value: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn(TONE[value] ?? "", className)}>
      {value.replace(/_/g, " ")}
    </Badge>
  );
}
