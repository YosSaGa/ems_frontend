import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, BarChart3, LineChart as LineChartIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { SectionLabel, Panel, StatusDot, ProportionBar } from "@/components/shared/dashboard-primitives.tsx";
import type { TeamMember } from "@/api/team-members.ts";
import { useAttendanceRecords, useClockStatus } from "@/api/attendance.ts";
import { useActiveWorkSession, useWorkSessions } from "@/api/work-sessions.ts";
import { useWorkAssignments } from "@/api/work-assignments.ts";
import { useWorkOrders, type WorkOrder } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { useScheduledJobs } from "@/api/scheduled-jobs.ts";
import { useWorkProgressUpdates } from "@/api/work-progress.ts";
import { useTechnicianReports } from "@/api/technician-reports.ts";
import { useCurrentCompensation } from "@/api/compensation.ts";
import { describeWorkTarget } from "@/lib/work-target.ts";
import { formatDateTime, formatTime } from "@/lib/datetime.ts";

const todayKey = () => new Date().toISOString().slice(0, 10);
const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};
const monthKey = () => todayKey().slice(0, 7);
const round1 = (n: number) => Math.round(n * 10) / 10;

// [Dashboard -- Personal Summary, v39 reference-exact restyle] A complete
// reference implementation (exact CSS variables + class structure) was
// supplied this round -- see PROGRESS_LOG.md v39 for the full point-by-
// point mapping. Notable, deliberate reversals of earlier rounds' own
// choices, all driven by "match the reference exactly": (1) Current State
// and Today are now two SEPARATE cards side by side on desktop (`1.15fr /
// 1fr`), not one combined hero -- matching the reference's `row-top` grid.
// (2) Today's three stats (Worked/Completed/OT) and This Month's four
// stats are now the SAME fixed size (26px) with no single "dominant"
// metric -- the reference's own `.stat .num` is one shared class with no
// size variation; hierarchy comes from banner position/order, not from
// making one number bigger than its neighbors. (3) Needs Attention only
// renders when there's a real overdue count (matching the reference's own
// `if (!overdue) return null` exactly) -- unlike v38, there is no longer a
// calm "nothing needs attention" state; flagged as a real behavior/
// information-loss tradeoff in PROGRESS_LOG.md, not silently dropped.
// (4) The reference's own status-color tokens (index.css) are used
// everywhere a status appears. (5) One deliberate, flagged DEVIATION from
// the reference: it includes a functional "Clock in" button on this card.
// That directly reintroduces exactly the workflow-action pattern this
// Dashboard has explicitly excluded since v30 (check-in/out belongs on
// /my-work only) and would require real business logic this task's own
// "styling pass only" rule excludes -- omitted, not implemented as a fake/
// dead button either. Everything else styled to match.
export function PersonalSummary({ me }: { me: TeamMember }) {
  const { data: clockStatus } = useClockStatus(me.id);
  const { data: activeSession } = useActiveWorkSession(me.id);
  const { data: attendanceRecords, isLoading: isLoadingAttendance } = useAttendanceRecords(me.id);
  const { data: assignments, isLoading: isLoadingAssignments } = useWorkAssignments({ teamMemberId: me.id });
  const { data: workOrders } = useWorkOrders();
  const { data: projects } = useProjects();
  const { data: scheduledJobs } = useScheduledJobs();
  const { data: sessions } = useWorkSessions({ teamMemberId: me.id });
  const { data: progressUpdates } = useWorkProgressUpdates({ teamMemberId: me.id });
  const { data: technicianReports } = useTechnicianReports();
  const { data: compensation } = useCurrentCompensation(me.id);

  const lookups = useMemo(() => ({ workOrders, projects, scheduledJobs }), [workOrders, projects, scheduledJobs]);
  const today = todayKey();
  const thisMonth = monthKey();

  const todayRecord = attendanceRecords?.find((r) => r.date === today) ?? null;
  const monthRecords = useMemo(() => (attendanceRecords ?? []).filter((r) => r.date.startsWith(thisMonth)), [attendanceRecords, thisMonth]);

  const monthHours = monthRecords.reduce((sum, r) => sum + Number(r.hoursWorked ?? 0), 0);
  const monthOT = monthRecords.reduce((sum, r) => sum + Number(r.overtimeHours ?? 0), 0);
  const workingDaysThisMonth = monthRecords.filter((r) => r.status === "present" || r.status === "late").length;
  const todayOT = Number(todayRecord?.overtimeHours ?? 0);

  // Today's hours: the daily-summary record once check-out has happened;
  // while still clocked in (no record yet, or checkOutAt still null),
  // computed live from the open clock-in instead of showing nothing.
  const todayHoursLive = useMemo(() => {
    if (todayRecord?.hoursWorked) return Number(todayRecord.hoursWorked);
    if (clockStatus?.clockedIn && clockStatus.lastEvent) {
      return (Date.now() - new Date(clockStatus.lastEvent.timestamp).getTime()) / 3_600_000;
    }
    return 0;
  }, [todayRecord, clockStatus]);

  // [Contextual comparison -- only shown when the underlying data is real]
  // Yesterday's own finalized daily-summary hours, compared against today's
  // (live if still clocked in). Only rendered when yesterday actually has a
  // recorded hoursWorked figure -- a day with no record (weekend, day off,
  // leave) has no honest baseline to compare against, so the comparison is
  // simply omitted rather than shown against a misleading "0h".
  const yesterdayRecord = attendanceRecords?.find((r) => r.date === yesterdayKey()) ?? null;
  const hoursVsYesterday = yesterdayRecord?.hoursWorked != null ? round1(todayHoursLive - Number(yesterdayRecord.hoursWorked)) : null;

  const currentWorkTarget = activeSession ? describeWorkTarget(activeSession, lookups) : null;
  const currentWorkLink = activeSession?.workOrderId ? `/work-orders/${activeSession.workOrderId}` : undefined;

  const assignedWorkOrders = useMemo(() => {
    const ids = new Set((assignments ?? []).filter((a) => a.workOrderId).map((a) => a.workOrderId as string));
    return (workOrders ?? []).filter((w) => ids.has(w.id));
  }, [assignments, workOrders]);

  const buckets = useMemo(() => {
    const notStarted: WorkOrder[] = [];
    const inProgress: WorkOrder[] = [];
    const onHold: WorkOrder[] = [];
    const completed: WorkOrder[] = [];
    const overdue: WorkOrder[] = [];
    for (const w of assignedWorkOrders) {
      if (w.status === "cancelled") continue;
      if (w.status === "completed") completed.push(w);
      else {
        if (w.status === "open") notStarted.push(w);
        else if (w.status === "in_progress") inProgress.push(w);
        else if (w.status === "on_hold") onHold.push(w);
        if (w.scheduleEnd < today) overdue.push(w);
      }
    }
    return { notStarted, inProgress, onHold, completed, overdue };
  }, [assignedWorkOrders, today]);

  // [Known data-quality limitation, kept from v1 research] "Completed this
  // month" uses `updatedAt` as a proxy for a completion date -- there is no
  // `completedAt` column on operations.work_orders. A Work Order edited (not
  // completed) in the current month, or completed in a prior month and later
  // touched again, can misattribute here. This is the safest existing
  // interpretation available without a database change, which this task's
  // brief explicitly says not to make unless the Dashboard would otherwise be
  // fundamentally incorrect -- it isn't, this is a minor edge case, not
  // documented as if it were exact.
  const completedThisMonth = buckets.completed.filter((w) => w.updatedAt.slice(0, 7) === thisMonth);
  const unfinishedCount = buckets.notStarted.length + buckets.inProgress.length + buckets.onHold.length;
  const overallProgressPct = buckets.completed.length + unfinishedCount > 0 ? Math.round((buckets.completed.length / (buckets.completed.length + unfinishedCount)) * 100) : null;

  const todaysProgressUpdates = (progressUpdates ?? []).filter((p) => p.occurredAt.slice(0, 10) === today);
  const todaysCompletedWork = assignedWorkOrders.filter((w) => w.status === "completed" && w.updatedAt.slice(0, 10) === today);

  // [Recent Activity] A single, compact, time-sorted feed combining
  // progress updates, closed Work Sessions, and submitted Technician
  // Reports -- capped short, situational awareness only, never a workflow
  // list. `kind` drives the per-item accent bar color below.
  const recentActivity = useMemo(() => {
    type Kind = "progress" | "checkout" | "report";
    type Entry = { id: string; at: string; text: string; kind: Kind };
    const entries: Entry[] = [];
    for (const p of progressUpdates ?? []) {
      entries.push({ id: `p-${p.id}`, at: p.occurredAt, text: `Logged ${p.progressPercent ?? "—"}% progress on ${describeWorkTarget(p, lookups)?.label ?? "a job"}`, kind: "progress" });
    }
    for (const s of sessions ?? []) {
      if (s.checkOutAt) entries.push({ id: `s-${s.id}`, at: s.checkOutAt, text: `Checked out of ${describeWorkTarget(s, lookups)?.label ?? "a job"}`, kind: "checkout" });
    }
    for (const r of technicianReports ?? []) {
      if (r.technicianId === me.id) entries.push({ id: `r-${r.id}`, at: r.date, text: `Submitted a Technician Report (${r.reportNumber.slice(0, 8).toUpperCase()})`, kind: "report" });
    }
    return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 5);
  }, [progressUpdates, sessions, technicianReports, me.id, lookups]);

  // [v39] Exact reference mapping: report -> progress/purple, checkout ->
  // brand teal, progress-log -> hold/amber (was violet/blue/emerald, this
  // round's own reasoned guess, before the reference gave exact values).
  const ACTIVITY_ACCENT: Record<"progress" | "checkout" | "report", string> = {
    progress: "bg-status-hold",
    checkout: "bg-primary",
    report: "bg-status-progress",
  };

  // [Hours Trend] Last 7 calendar days -- a plain CSS bar chart, no
  // charting library. [v39] Single brand-teal color per day (was a
  // stacked regular/OT two-color bar) -- the reference's own `.bar` class
  // has no OT sub-segment at all, just one color with reduced opacity for
  // non-today days; matched exactly. The OT figure itself is still fully
  // visible elsewhere (Today, This Month), so this is a chart-only
  // simplification, not a loss of the underlying data anywhere else.
  const last7Days = useMemo(() => {
    const days: { key: string; label: string; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const record = attendanceRecords?.find((r) => r.date === key);
      const hours = Number(record?.hoursWorked ?? 0);
      days.push({ key, label: d.toLocaleDateString(undefined, { weekday: "short" }), total: hours });
    }
    return days;
  }, [attendanceRecords]);
  // [Y-axis] A "nice" rounded scale max (next even number, minimum 2h)
  // rather than the raw max value -- so the axis reads as a real scale
  // (0h / 4h / 8h) instead of an arbitrary number matching whatever the
  // tallest bar happens to be.
  const rawMaxDayHours = Math.max(1, ...last7Days.map((d) => d.total));
  const yAxisMax = Math.max(2, Math.ceil(rawMaxDayHours / 2) * 2);
  const weekTotalHours = round1(last7Days.reduce((sum, d) => sum + d.total, 0));
  const [trendChartType, setTrendChartType] = useState<"bar" | "line">("bar");

  const stateHeadline = clockStatus?.clockedIn
    ? `Clocked in · ${round1(todayHoursLive)}h so far today`
    : todayHoursLive > 0
      ? `Not clocked in · ${round1(todayHoursLive)}h today`
      : "Not clocked in today";

  return (
    <div className="space-y-4">
      {/* Needs Attention -- the FIRST band on the page, full width, a real
          light-red surface tint, never a small corner badge. [v39] Gated
          on overdue > 0 ONLY, matching the reference's own `if (!overdue)
          return null` exactly -- unlike v38, there is no "all clear" state
          when overdue is 0 but On Hold/Unfinished exist; that information
          simply isn't surfaced at page-top in that case. A real, flagged
          behavior change, not a silent regression -- see PROGRESS_LOG.md
          v39. Not built on `Panel`: the reference's own `.attention` style
          is a distinct recipe (different padding, no shadow) from `.card`. */}
      {buckets.overdue.length > 0 && (
        <div className="flex items-center gap-3.5 bg-status-overdue-tint border border-[#F3D3D3] rounded-xl px-[18px] py-3.5">
          <div className="w-[34px] h-[34px] rounded-[9px] bg-status-overdue flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-[18px] h-[18px] text-white" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#7A1F1F]">
              {buckets.overdue.length} job{buckets.overdue.length > 1 ? "s" : ""} overdue
            </div>
            <div className="text-xs text-[#9B4A4A] mt-0.5">Review before starting new work today</div>
          </div>
          <div className="flex flex-wrap gap-2 ml-auto">
            {buckets.onHold.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs font-semibold bg-card border border-black/5 rounded-full px-2.5 py-1.5">
                <span className="w-[7px] h-[7px] rounded-full bg-status-hold flex-shrink-0" />
                {buckets.onHold.length} on hold
              </div>
            )}
            {unfinishedCount > 0 && (
              <Link to="/work-orders" className="flex items-center gap-1.5 text-xs font-semibold bg-card border border-black/5 rounded-full px-2.5 py-1.5">
                <span className="w-[7px] h-[7px] rounded-full bg-status-notstarted flex-shrink-0" />
                {unfinishedCount} unfinished total
              </Link>
            )}
          </div>
        </div>
      )}

      {/* row-top: Current State | Today -- two SEPARATE cards side by side
          on desktop (1.15fr / 1fr, matching the reference's `row-top`
          grid exactly), stacked on mobile. [v39] Previously one combined
          hero card; the reference keeps them as two distinct `.card`
          elements in one grid row. */}
      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-4">
        <Panel className={clockStatus?.clockedIn ? "flex flex-col justify-center border-l-4 border-l-[#0f766e]" : "flex flex-col justify-center"}>
          {isLoadingAttendance ? (
            <Skeleton className="h-8 w-64" />
          ) : (
            <div className="flex items-center justify-between gap-4">
              {/* Status -- left side */}
              <div>
                <div className="flex items-center gap-2.5">
                  <StatusDot active={!!clockStatus?.clockedIn} />
                  <span className="text-[15px] font-bold">{stateHeadline}</span>
                </div>
                <p className="text-[12.5px] text-muted-foreground mt-1.5 ml-[18px]">
                  {currentWorkTarget ? (
                    <>
                      Working on{" "}
                      {currentWorkLink ? (
                        <Link to={currentWorkLink} className="text-foreground hover:text-primary underline underline-offset-2">
                          {currentWorkTarget.label}
                        </Link>
                      ) : (
                        <span className="text-foreground">{currentWorkTarget.label}</span>
                      )}
                    </>
                  ) : clockStatus?.clockedIn ? (
                    "No active job session"
                  ) : (
                    "No active job session today"
                  )}
                </p>
                {clockStatus?.clockedIn && clockStatus.lastEvent && (
                  <p className="text-[11.5px] text-muted-foreground/80 mt-0.5 ml-[18px]">Since {formatTime(clockStatus.lastEvent.timestamp)}</p>
                )}
              </div>

              {/* [v43] Was omitted in v39 (the reference's functional
                  "Clock in" button would have reintroduced a real
                  check-in action on the Dashboard). This is a plain
                  navigation link to /my-work styled as a button -- it
                  performs no check-in itself, so it doesn't reintroduce
                  any business logic here; the real clock-in flow (GPS +
                  photo evidence) still lives only on /my-work. */}
              <Link
                to="/my-work"
                className="group flex-shrink-0 inline-flex items-center gap-2 bg-primary text-primary-foreground text-sm font-semibold px-6 py-3.5 rounded-xl hover:bg-[#0d5f59] transition-colors"
              >
                {clockStatus?.clockedIn ? "Go to My Work" : "Clock in"}
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          )}
        </Panel>

        <Panel>
          {isLoadingAttendance ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="grid grid-cols-3 divide-x divide-border">
              <div className="px-3.5 first:pl-0">
                <div className="text-[26px] font-bold tracking-tight tabular-nums">{round1(todayHoursLive)}h</div>
                <div className="text-xs text-muted-foreground mt-[3px]">Worked today</div>
                {hoursVsYesterday !== null && (
                  <div className="text-[11.5px] text-status-completed font-medium mt-0.5">
                    {hoursVsYesterday >= 0 ? "+" : ""}
                    {hoursVsYesterday}h vs yesterday
                  </div>
                )}
              </div>
              <div className="px-3.5">
                <div className="text-[26px] font-bold tracking-tight tabular-nums">{todaysCompletedWork.length}</div>
                <div className="text-xs text-muted-foreground mt-[3px]">
                  Completed{todaysProgressUpdates.length > 0 ? ` · ${todaysProgressUpdates.length} updates` : ""}
                </div>
              </div>
              <div className="px-3.5">
                <div className={`text-[26px] font-bold tracking-tight tabular-nums ${todayOT > 0 ? "text-status-hold" : ""}`}>{round1(todayOT)}h</div>
                <div className="text-xs text-muted-foreground mt-[3px]">Overtime</div>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* This Month -- four equal stats, same size/treatment as Today's
          (the reference's `.stat .num` is one shared class with no size
          variation between cards). [Reordered above Work Standing per
          explicit request.] */}
      <Panel>
        <SectionLabel>This month</SectionLabel>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-border">
          <div className="px-3.5 pb-3 sm:pb-0 first:pl-0">
            <div className="text-[26px] font-bold tracking-tight tabular-nums">{round1(monthHours)}h</div>
            <div className="text-xs text-muted-foreground mt-[3px]">Total hours</div>
          </div>
          <div className="px-3.5 pb-3 sm:pb-0">
            <div className={`text-[26px] font-bold tracking-tight tabular-nums ${monthOT > 0 ? "text-status-hold" : ""}`}>{round1(monthOT)}h</div>
            <div className="text-xs text-muted-foreground mt-[3px]">Total OT</div>
          </div>
          <div className="px-3.5 pt-3 sm:pt-0">
            <div className="text-[26px] font-bold tracking-tight tabular-nums">{workingDaysThisMonth}</div>
            <div className="text-xs text-muted-foreground mt-[3px]">Working days</div>
          </div>
          <Link to="/work-orders" className="px-3.5 pt-3 sm:pt-0 hover:opacity-70 transition-opacity">
            <div className="text-[26px] font-bold tracking-tight tabular-nums">{completedThisMonth.length}</div>
            <div className="text-xs text-muted-foreground mt-[3px]">Completed</div>
          </Link>
        </div>
      </Panel>

      {/* Work Standing -- Percentage | Bar | Legend, matching the
          reference's `standing-body` order exactly (was Bar | Percentage
          | Legend). Overdue/Unfinished stay in Needs Attention above, not
          repeated here. */}
      <Panel>
        <SectionLabel>Work standing</SectionLabel>
        {isLoadingAssignments ? (
          <Skeleton className="h-10 w-full rounded-lg" />
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
            <div className="sm:w-[90px] flex-shrink-0 text-center">
              <div className="text-[26px] font-bold tracking-tight tabular-nums">{overallProgressPct !== null ? `${overallProgressPct}%` : "—"}</div>
              <div className="text-[11.5px] text-muted-foreground">Overall progress</div>
            </div>
            <div className="flex-1">
              <ProportionBar
                segments={[
                  { value: buckets.completed.length, className: "bg-status-completed", label: "Completed" },
                  { value: buckets.inProgress.length, className: "bg-status-progress", label: "In Progress" },
                  { value: buckets.onHold.length, className: "bg-status-hold", label: "On Hold" },
                  { value: buckets.notStarted.length, className: "bg-status-notstarted", label: "Not Started" },
                ]}
              />
            </div>
            <div className="flex flex-col gap-2 sm:w-[150px] flex-shrink-0">
              {[
                { label: "Completed", count: buckets.completed.length, dot: "bg-status-completed" },
                { label: "In Progress", count: buckets.inProgress.length, dot: "bg-status-progress" },
                { label: "On Hold", count: buckets.onHold.length, dot: "bg-status-hold" },
                { label: "Not Started", count: buckets.notStarted.length, dot: "bg-status-notstarted" },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-2 text-[12.5px]">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${row.dot}`} />
                  <span className="text-muted-foreground flex-1">{row.label}</span>
                  <span className="font-bold tabular-nums">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Panel>

      {/* row-bottom: Hours Trend | Recent Activity -- 1.3fr / 1fr, matching
          the reference exactly (was 3fr/2fr, this round's own earlier
          estimate). */}
      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-4">
        {/* [v42] `flex flex-col` + the chart row as `flex-1` -- this Panel
            is a CSS Grid item next to Recent Activity, which stretches
            both cards to equal height by default. Previously the chart's
            own height was a fixed 120px regardless of how much extra
            height the grid gave the card, leaving visible empty space
            below it whenever Recent Activity was taller. Now the chart
            itself grows to fill whatever height the card actually has. */}
        <Panel className="flex flex-col">
          <div className="flex items-start justify-between">
            <SectionLabel>Hours trend</SectionLabel>
            {/* [Chart form toggle] Bar for comparing individual days at a
                glance; Line for reading the week's overall trend/shape.
                Both share the same axes/scale, so switching never
                reflows the surrounding layout. */}
            <div className="flex items-center gap-0.5 -mt-1">
              <button
                type="button"
                onClick={() => setTrendChartType("bar")}
                aria-label="Show as bar chart"
                aria-pressed={trendChartType === "bar"}
                className={`p-1.5 rounded-md transition-colors ${trendChartType === "bar" ? "bg-primary/10 text-primary" : "text-text-tertiary hover:text-muted-foreground"}`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTrendChartType("line")}
                aria-label="Show as line chart"
                aria-pressed={trendChartType === "line"}
                className={`p-1.5 rounded-md transition-colors ${trendChartType === "line" ? "bg-primary/10 text-primary" : "text-text-tertiary hover:text-muted-foreground"}`}
              >
                <LineChartIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <p className="text-[12.5px] text-muted-foreground mb-[18px] tabular-nums">{weekTotalHours}h this week</p>

          <div className="flex-1 flex gap-2 min-h-[120px]">
            {/* Y axis -- hour scale, 0 / half / max, aligned to the chart
                area's own height so each label sits at its true gridline. */}
            <div className="flex flex-col justify-between pb-[19px] text-[10px] text-text-tertiary text-right leading-none">
              <span>{yAxisMax}h</span>
              <span>{round1(yAxisMax / 2)}h</span>
              <span>0h</span>
            </div>

            <div className="flex-1 min-w-0 flex flex-col">
              <div className="relative flex-1 border-l border-b border-border">
                {/* Horizontal gridlines at the same 0/half/max positions as
                    the Y-axis labels. */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                  <div className="border-t border-border/50 w-full" />
                  <div className="border-t border-border/50 w-full" />
                  <div className="w-full" />
                </div>

                {trendChartType === "bar" ? (
                  <div className="absolute inset-0 flex items-end gap-3.5 px-2">
                    {last7Days.map((d) => (
                      <div key={d.key} className="flex-1 h-full flex items-end justify-center">
                        <div
                          className={`w-full max-w-[42px] rounded-t-[6px] bg-primary transition-opacity hover:opacity-100 ${d.key === today ? "opacity-100" : "opacity-[0.85]"}`}
                          style={{ height: `${(d.total / yAxisMax) * 100}%` }}
                          title={`${round1(d.total)}h`}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="absolute inset-2">
                    <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polyline
                        points={last7Days.map((d, i) => `${(i / (last7Days.length - 1)) * 100},${100 - (d.total / yAxisMax) * 100}`).join(" ")}
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    {last7Days.map((d, i) => (
                      <span
                        key={d.key}
                        className={`absolute w-2 h-2 rounded-full bg-primary -translate-x-1/2 -translate-y-1/2 ${d.key === today ? "ring-2 ring-primary/25" : ""}`}
                        style={{ left: `${(i / (last7Days.length - 1)) * 100}%`, top: `${100 - (d.total / yAxisMax) * 100}%` }}
                        title={`${round1(d.total)}h`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* X axis -- day labels, one per data point. */}
              <div className="flex gap-3.5 px-2 mt-1.5">
                {last7Days.map((d) => (
                  <span key={d.key} className="flex-1 text-center text-[11px] text-text-tertiary">
                    {d.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionLabel>Recent activity</SectionLabel>
          <div className="divide-y divide-surface-alt">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            ) : (
              recentActivity.map((e) => (
                <div key={e.id} className="flex gap-[11px] py-[11px] first:pt-0 last:pb-0">
                  <div className={`w-[3px] rounded-[3px] flex-shrink-0 self-stretch ${ACTIVITY_ACCENT[e.kind]}`} />
                  <div>
                    <div className="text-[13px] font-semibold leading-[1.4]">{e.text}</div>
                    <div className="text-[11.5px] text-text-tertiary mt-0.5">{formatDateTime(e.at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Payroll -- the final, quietest tier: a single line, only if a real
          compensation record exists; no estimate, no invented multiplier,
          no fabricated take-home figure. Not present in the reference
          (out of its demo's scope) -- kept unchanged from earlier rounds. */}
      {compensation && (
        <p className="text-xs text-muted-foreground pt-2">
          Base pay: {Number(compensation.baseSalary).toLocaleString(undefined, { style: "currency", currency: "USD" })} /{" "}
          {compensation.paymentFrequency === "hourly" ? "hour" : compensation.paymentFrequency.replace(/ly$/, "")} ·{" "}
          <Link to="/hr/payroll-periods" className="hover:text-primary underline underline-offset-2">
            View payroll
          </Link>
        </p>
      )}
    </div>
  );
}
