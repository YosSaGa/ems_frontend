import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, FolderKanban, TrendingUp, UsersRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { SectionLabel, InlineMetric, Panel } from "@/components/shared/dashboard-primitives.tsx";
import { useTeamMembers } from "@/api/team-members.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { useWorkSessions } from "@/api/work-sessions.ts";
import { useWorkProgressUpdates } from "@/api/work-progress.ts";
import { useClockEvents } from "@/api/attendance.ts";
import { describeWorkTarget } from "@/lib/work-target.ts";
import { formatTime } from "@/lib/datetime.ts";

const todayKey = () => new Date().toISOString().slice(0, 10);

// [Dashboard -- role-aware, v32] Same visual language as PersonalSummary:
// the four headline figures are now an inline metric row (typography, no
// boxes) instead of a grid of equal-weight StatTile cards; the list-shaped
// content below (who's working, active projects, recent activity) keeps a
// bordered `Panel` since that's genuinely what it is -- a list, not a
// number. Every figure remains a real count/filter over already-fetched
// data (Work Orders, Projects, Work Sessions, Team Members, Attendance
// events), never a fabricated statistic.
export function ManagerOverview() {
  const { data: teamMembers, isLoading: isLoadingTeam } = useTeamMembers();
  const { data: workOrders, isLoading: isLoadingWO } = useWorkOrders();
  const { data: projects } = useProjects();
  const { data: sessions } = useWorkSessions();
  const { data: progressUpdates } = useWorkProgressUpdates();
  const { data: clockEvents } = useClockEvents();

  const lookups = { projects, workOrders };

  const memberName = (id: string) => teamMembers?.find((m) => m.id === id)?.name ?? id;

  const { activeWorkOrders, overdueWorkOrders } = useMemo(() => {
    const today = todayKey();
    const active = (workOrders ?? []).filter((w) => w.status !== "completed" && w.status !== "cancelled");
    const overdue = active.filter((w) => w.scheduleEnd < today);
    return { activeWorkOrders: active, overdueWorkOrders: overdue };
  }, [workOrders]);

  const activeProjects = (projects ?? []).filter((p) => p.status === "active" || p.status === "planning");

  const currentlyWorking = useMemo(() => {
    if (!clockEvents) return [];
    const latestByEmployee = new Map<string, (typeof clockEvents)[number]>();
    for (const e of clockEvents) {
      const existing = latestByEmployee.get(e.employeeId);
      if (!existing || new Date(e.timestamp) > new Date(existing.timestamp)) latestByEmployee.set(e.employeeId, e);
    }
    return [...latestByEmployee.values()].filter((e) => e.clockType === "clock_in");
  }, [clockEvents]);

  const recentSessions = (sessions ?? []).slice(0, 6);
  const recentProgress = (progressUpdates ?? []).slice(0, 5);

  const isLoading = isLoadingTeam || isLoadingWO;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <SectionLabel>Team overview</SectionLabel>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <InlineMetric label="Active Work Orders" value={String(activeWorkOrders.length)} />
          <InlineMetric label="Overdue Work Orders" value={String(overdueWorkOrders.length)} tone={overdueWorkOrders.length > 0 ? "warning" : "default"} to="/work-orders" />
          <InlineMetric label="Active Projects" value={String(activeProjects.length)} />
          <InlineMetric label="Currently working" value={String(currentlyWorking.length)} to="/hr/attendance" />
        </div>
      </div>

      {overdueWorkOrders.length > 0 && (
        <Panel className="border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2 text-sm font-medium text-destructive mb-2">
            <AlertTriangle className="w-4 h-4" />
            Overdue Work Orders
          </div>
          <div className="space-y-2">
            {overdueWorkOrders.slice(0, 5).map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 text-sm">
                <Link to={`/work-orders/${w.id}`} className="hover:underline truncate">
                  {w.number} — {w.title}
                </Link>
                <span className="text-destructive text-xs font-medium flex-shrink-0">Due {w.scheduleEnd}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid md:grid-cols-2 gap-6 border-t border-border/60 pt-6">
        <Panel>
          <div className="flex items-center justify-between mb-3">
            <span className="flex items-center gap-2 text-sm font-medium text-foreground/70">
              <UsersRound className="w-4 h-4" />
              Team Currently Working
            </span>
            <Link to="/hr/attendance" className="text-xs text-muted-foreground hover:text-foreground">
              View attendance
            </Link>
          </div>
          <div className="space-y-2">
            {currentlyWorking.length === 0 ? (
              <p className="text-sm text-muted-foreground">No one is currently clocked in.</p>
            ) : (
              currentlyWorking.slice(0, 8).map((e) => (
                <div key={e.id} className="flex items-center justify-between text-sm">
                  <span>{e.employeeName}</span>
                  <span className="text-xs text-muted-foreground">since {formatTime(e.timestamp)}</span>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground/70 mb-3">
            <FolderKanban className="w-4 h-4" />
            Active Projects
          </div>
          <div className="space-y-2">
            {activeProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active projects.</p>
            ) : (
              activeProjects.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <Link to="/projects" className="hover:underline truncate">
                    {p.name}
                  </Link>
                  <StatusBadge value={p.status} />
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Panel>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground/70 mb-3">
            <ClipboardList className="w-4 h-4" />
            Recent Technician Activity
          </div>
          <div className="space-y-2">
            {recentSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            ) : (
              recentSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">
                    {memberName(s.teamMemberId)} · {describeWorkTarget(s, lookups)?.label ?? "—"}
                  </span>
                  <StatusBadge value={s.status} />
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground/70 mb-3">
            <TrendingUp className="w-4 h-4" />
            Recent Progress Updates
          </div>
          <div className="space-y-2">
            {recentProgress.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent updates.</p>
            ) : (
              recentProgress.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-muted-foreground">
                    {memberName(p.teamMemberId)} · {describeWorkTarget(p, lookups)?.label ?? "—"}
                  </span>
                  {p.progressPercent !== null && <span className="font-medium flex-shrink-0">{p.progressPercent}%</span>}
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
