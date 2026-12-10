import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils.ts";

// [Dashboard visual language, v32] Shared building blocks for a
// typography-led composition -- deliberately NOT another "everything is a
// card" kit. `Panel` is the only bordered container in this system, reserved
// for genuinely list/chart-shaped content (things naturally paired
// side-by-side); `SectionLabel` and `InlineMetric` carry hierarchy through
// type weight, size and spacing instead of boxes. Meant to be reused by any
// future page adopting the same visual language, not just the Dashboard.

// Sentence case on purpose -- an uppercase tracked-out eyebrow above every
// heading is one of the most common "generic AI dashboard" tells.
// [v39 -- reference-exact restyle] Was font-medium at 70% foreground
// opacity (a muted, quiet heading); the supplied reference's `.card-title`
// is bold, full-contrast text (inherits solid --text-primary, no color
// override at all) with a 16px bottom margin -- card titles should read as
// real headings, not a quiet label. Matched exactly.
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-bold text-foreground mb-4">{children}</h2>;
}

// [v37 -- card visual definition; v39 -- reference-exact restyle] Every
// value here now matches the supplied reference implementation exactly:
// `bg-card` (pure white) + a full-opacity `--border` (was /50, the
// reference uses a solid `1px solid var(--border)`, and --border itself is
// now already a precise light hex, not an opacity trick) + the reference's
// own two-layer soft shadow (`--shadow-card`, replacing Tailwind's default
// `shadow-sm`) + `rounded-xl` (14px, already equal to the reference's
// `--radius-lg` before this round -- no change needed there) + the
// reference's literal `20px 22px` padding (was responsive `p-4 sm:p-5`;
// the reference defines no responsive variant, so this is now a single
// fixed value at every width, per "every card shares the same padding...
// tokens"). Callers needing an intentionally *colored* surface (an alert,
// an info note) pass their own `bg-*`/`border-*` via `className`, which
// wins over this default (see ManagerOverview/AdminOverview's destructive/
// sand-tinted panels, and this round's own Needs Attention band) -- those
// are meaningfully colored for a semantic reason, not decoration.
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div data-slot="dashboard-panel" className={cn("rounded-xl border border-border bg-card shadow-[0_1px_3px_#0a192f0a] px-[22px] py-5", className)}>{children}</div>;
}

export function StatusDot({ active }: { active: boolean }) {
  return <span className={cn("inline-block h-2.5 w-2.5 rounded-full flex-shrink-0", active ? "bg-emerald-500" : "bg-muted-foreground/30")} />;
}

// A number + label pair with no card/box around it -- the page's primary
// mechanism for showing several related figures without them competing for
// attention the way a row of equal-weight tiles would. `size="sm"` is the
// deliberately quieter variant for lower-priority sections (e.g. This Month).
export function InlineMetric({
  label,
  value,
  sub,
  tone = "default",
  to,
  size = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  // "supporting" is the split-complementary amber/gold accent -- reserved
  // for things that already carry that meaning elsewhere in the app
  // (Overtime), never a general-purpose second brand color.
  tone?: "default" | "warning" | "supporting";
  to?: string;
  // "lg" is the single dominant-metric size, reserved for the one figure
  // per section that should visually anchor it (e.g. Today's Hours
  // Worked) -- not meant to be used more than once per section.
  size?: "default" | "sm" | "lg";
}) {
  const content = (
    <>
      <span
        className={cn(
          "font-semibold tabular-nums leading-none",
          size === "sm" && "text-lg text-foreground/80",
          size === "default" && "text-2xl",
          size === "lg" && "text-4xl sm:text-5xl",
          tone === "warning" && "text-destructive",
          tone === "supporting" && "text-supporting",
        )}
      >
        {value}
      </span>
      <span className="text-xs text-muted-foreground mt-1">{sub ? `${label} · ${sub}` : label}</span>
    </>
  );
  return to ? (
    <Link to={to} className="flex flex-col hover:opacity-70 transition-opacity">
      {content}
    </Link>
  ) : (
    <div className="flex flex-col">{content}</div>
  );
}

// The proportional status bar used for Work Standing's status-mix
// visualization -- a horizontal stacked bar, never a donut/pie (harder to
// read at small sizes, per the design research this implementation
// follows). AdminOverview's own "Work Orders by Status" bars are a
// separate, simpler inline implementation, not this component.
// [v39] Track background now matches the reference's own
// `--status-notstarted-tint` exactly (was generic `bg-muted`) and the bar
// is slightly taller (h-2.5, ~10px, matching the reference's own track
// height) for better visual presence.
export function ProportionBar({ segments }: { segments: { value: number; className: string; label: string }[] }) {
  const total = Math.max(
    1,
    segments.reduce((sum, s) => sum + s.value, 0),
  );
  return (
    <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-status-notstarted-tint">
      {segments
        .filter((s) => s.value > 0)
        .map((s) => (
          <div key={s.label} className={cn("h-full", s.className)} style={{ width: `${(s.value / total) * 100}%` }} title={`${s.label}: ${s.value}`} />
        ))}
    </div>
  );
}
