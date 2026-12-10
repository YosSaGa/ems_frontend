import { useMemo } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, FolderKanban, TrendingUp, UsersRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { SectionLabel, Panel } from "@/components/shared/dashboard-primitives.tsx";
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
    <div className="space-y-6">
      <div>
        <SectionLabel>Team overview</SectionLabel>
        <div className="cirrus-summary cirrus-summary-4" aria-label="Team summary">
          <div>
            <span>Active Work Orders</span>
            <strong>{activeWorkOrders.length.toLocaleString()}</strong>
          </div>
          <Link to="/work-orders">
            <span>Overdue Work Orders</span>
            <strong className={overdueWorkOrders.length > 0 ? "cirrus-summary-warn" : undefined}>
              {overdueWorkOrders.length.toLocaleString()}
            </strong>
          </Link>
          <div>
            <span>Active Projects</span>
            <strong>{activeProjects.length.toLocaleString()}</strong>
          </div>
          <Link to="/hr/attendance">
            <span>Currently working</span>
            <strong className="cirrus-summary-accent">{currentlyWorking.length.toLocaleString()}</strong>
          </Link>
        </div>
      </div>

      {overdueWorkOrders.length > 0 && (
        <Panel className="border-red-200/80 bg-red-50/60">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-red-800 mb-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/15 text-red-700">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <span>Overdue Work Orders</span>
          </div>
          <div className="space-y-2">
            {overdueWorkOrders.slice(0, 5).map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-3 text-sm rounded-lg border border-red-200/70 bg-white px-3 py-2">
                <Link to={`/work-orders/${w.id}`} className="font-medium text-[#0b1e36] hover:underline truncate">
                  {w.number} — {w.title}
                </Link>
                <span className="text-red-700 text-xs font-semibold tabular-nums flex-shrink-0">Due {w.scheduleEnd}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Panel>
          <div className="flex items-center justify-between mb-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
                <UsersRound className="w-4 h-4" />
              </span>
              <span>Team Currently Working</span>
            </span>
            <Link to="/hr/attendance" className="text-xs font-medium text-[#0f766e] hover:underline">
              View attendance →
            </Link>
          </div>
          <div className="space-y-1">
            {currentlyWorking.length === 0 ? (
              <p className="text-sm text-muted-foreground">No one is currently clocked in.</p>
            ) : (
              currentlyWorking.slice(0, 8).map((e) => (
                <div key={e.id} className="flex items-center justify-between text-sm rounded-lg px-2.5 py-1.5 hover:bg-[#f8fafc] transition-colors">
                  <span className="flex items-center gap-2 text-[#0b1e36] font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 flex-shrink-0" />
                    {e.employeeName}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">since {formatTime(e.timestamp)}</span>
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between mb-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
                <FolderKanban className="w-4 h-4" />
              </span>
              <span>Active Projects</span>
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-xs font-semibold text-[#475569] tabular-nums">
              {activeProjects.length}
            </span>
          </div>
          <div className="space-y-1">
            {activeProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active projects.</p>
            ) : (
              activeProjects.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm rounded-lg px-2.5 py-1.5 hover:bg-[#f8fafc] transition-colors">
                  <Link to="/projects" className="text-[#0b1e36] font-medium hover:underline truncate">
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
          <div className="flex items-center justify-between mb-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
                <ClipboardList className="w-4 h-4" />
              </span>
              <span>Recent Technician Activity</span>
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-xs font-semibold text-[#475569] tabular-nums">
              {recentSessions.length}
            </span>
          </div>
          <div className="space-y-1">
            {recentSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            ) : (
              recentSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 text-sm rounded-lg px-2.5 py-1.5 hover:bg-[#f8fafc] transition-colors">
                  <span className="truncate text-[#0b1e36]">
                    {memberName(s.teamMemberId)} · {describeWorkTarget(s, lookups)?.label ?? "—"}
                  </span>
                  <StatusBadge value={s.status} />
                </div>
              ))
            )}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center justify-between mb-4">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36]">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span>Recent Progress Updates</span>
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-xs font-semibold text-[#475569] tabular-nums">
              {recentProgress.length}
            </span>
          </div>
          <div className="space-y-1">
            {recentProgress.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent updates.</p>
            ) : (
              recentProgress.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 text-sm rounded-lg px-2.5 py-1.5 hover:bg-[#f8fafc] transition-colors">
                  <span className="truncate text-muted-foreground">
                    {memberName(p.teamMemberId)} · {describeWorkTarget(p, lookups)?.label ?? "—"}
                  </span>
                  {p.progressPercent !== null && <span className="font-semibold text-[#0b1e36] tabular-nums flex-shrink-0">{p.progressPercent}%</span>}
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
