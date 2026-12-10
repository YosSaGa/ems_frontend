import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, Info, UsersRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { SectionLabel, Panel } from "@/components/shared/dashboard-primitives.tsx";
import { useTeamMembers } from "@/api/team-members.ts";
import { useWorkOrders, WORK_ORDER_STATUSES } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";

const todayKey = () => new Date().toISOString().slice(0, 10);

// [Dashboard -- role-aware, v32] Same visual language as PersonalSummary/
// ManagerOverview: headline figures as an inline metric row, list/chart
// content in bordered Panels. Deliberately no cost/revenue widget -- no
// invoicing/accounting frontend API client exists yet (sales.invoices/
// quotations are `functional: false` in nav-config.ts) -- named as a gap
// below rather than fabricated. Org-wide operational overview only, not a
// company-wide BI dashboard.
export function AdminOverview() {
  const { data: teamMembers, isLoading: isLoadingTeam } = useTeamMembers();
  const { data: workOrders, isLoading: isLoadingWO } = useWorkOrders();
  const { data: projects } = useProjects();

  const isLoading = isLoadingTeam || isLoadingWO;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  const today = todayKey();
  const activeWorkOrders = (workOrders ?? []).filter((w) => w.status !== "completed" && w.status !== "cancelled");
  const overdueWorkOrders = activeWorkOrders.filter((w) => w.scheduleEnd < today);
  const activeProjects = (projects ?? []).filter((p) => p.status === "active" || p.status === "planning");
  const activeTeamMembers = (teamMembers ?? []).filter((m) => m.status === "active");

  const statusCounts = WORK_ORDER_STATUSES.map((status) => ({
    status,
    count: (workOrders ?? []).filter((w) => w.status === status).length,
  })).filter((s) => s.count > 0);
  const maxStatusCount = Math.max(1, ...statusCounts.map((s) => s.count));

  const departmentCounts = new Map<string, number>();
  for (const m of activeTeamMembers) departmentCounts.set(m.department, (departmentCounts.get(m.department) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div>
        <SectionLabel>Organization overview</SectionLabel>
        <div className="cirrus-summary cirrus-summary-4" aria-label="Organization summary">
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
          <Link to="/hr/employees">
            <span>Active Team Members</span>
            <strong className="cirrus-summary-accent">{activeTeamMembers.length.toLocaleString()}</strong>
          </Link>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Panel>
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36] mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
              <ClipboardList className="w-4 h-4" />
            </span>
            <span>Work Orders by Status</span>
          </div>
          <div className="space-y-3">
            {statusCounts.map((s) => (
              <div key={s.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <StatusBadge value={s.status} />
                  <span className="font-semibold text-[#0b1e36] tabular-nums">{s.count}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#e2e8f0] overflow-hidden">
                  <div className="h-full rounded-full bg-[#0f766e]" style={{ width: `${(s.count / maxStatusCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1e36] mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f5f9] text-[#0b1e36]">
              <UsersRound className="w-4 h-4" />
            </span>
            <span>Workforce by Department</span>
          </div>
          <div className="space-y-1">
            {[...departmentCounts.entries()].map(([department, count]) => (
              <div key={department} className="flex items-center justify-between text-sm rounded-lg px-2.5 py-1.5 hover:bg-[#f8fafc] transition-colors">
                <span className="text-[#0b1e36]">{department}</span>
                <span className="font-semibold text-[#0b1e36] tabular-nums">{count}</span>
              </div>
            ))}
            <Link to="/hr/employees" className="text-xs font-medium text-[#0f766e] hover:underline inline-block pt-2 px-2.5">
              View all employees →
            </Link>
          </div>
        </Panel>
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
            {overdueWorkOrders.slice(0, 6).map((w) => (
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

      <Panel className="border-[#cbd5e1] bg-[#f1f5f9]/70">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-[#475569] flex-shrink-0 mt-0.5" />
          <p className="text-sm text-[#334155]">
            Financial/cost overview (revenue, outstanding invoices) isn't shown here -- no invoicing or accounting data is wired up on the frontend yet
            (<code>sales.invoices</code>/<code>quotations</code> have backend APIs but no frontend client exists to read them). Adding a cost widget here
            would mean fabricating numbers rather than reading real data.
          </p>
        </div>
      </Panel>
    </div>
  );
}
