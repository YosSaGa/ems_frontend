import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils.ts";

type StatTone = "default" | "turquoise" | "success" | "warning" | "danger";

const ICON_TONE: Record<StatTone, string> = {
  default: "bg-muted text-muted-foreground",
  turquoise: "bg-primary/10 text-primary",
  success: "bg-status-success/10 text-status-success",
  warning: "bg-status-warning/10 text-status-warning",
  danger: "bg-status-danger/10 text-status-danger",
};

export function StatStrip({
  children,
  columns = 4,
  className,
}: {
  children: ReactNode;
  columns?: 3 | 4;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "stat-strip-enter grid gap-3",
        columns === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
  onClick,
  pressed,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: StatTone;
  className?: string;
  onClick?: () => void;
  pressed?: boolean;
}) {
  const Element = onClick ? "button" : "div";
  return (
    <Element
      {...(onClick ? { type: "button" as const, onClick, "aria-pressed": pressed } : {})}
      className={cn(
        "group/stat flex min-w-0 items-start justify-between gap-3 rounded-xl border border-border bg-card px-4 py-4 text-left shadow-[0_1px_3px_#0a192f0a]",
        onClick &&
          "cursor-pointer transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        pressed && "border-primary ring-1 ring-primary",
        className,
      )}
    >
      <span className="block min-w-0 space-y-1">
        <span className="block text-xs font-medium text-muted-foreground">{label}</span>
        <span
          key={value}
          className="metric-change block text-2xl leading-tight font-semibold tracking-tight tabular-nums break-words text-foreground"
        >
          {value}
        </span>
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </span>
      {Icon && (
        <span
          className={cn(
            "flex size-9 shrink-0 rounded-lg items-center justify-center transition-transform duration-200 motion-reduce:transition-none group-hover/stat:scale-110 motion-reduce:group-hover/stat:scale-100",
            ICON_TONE[tone],
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
      )}
    </Element>
  );
}
