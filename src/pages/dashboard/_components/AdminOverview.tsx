import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, Info, UsersRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { SectionLabel, InlineMetric, Panel } from "@/components/shared/dashboard-primitives.tsx";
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
    <div className="space-y-8">
      <div>
        <SectionLabel>Organization overview</SectionLabel>
        <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
          <InlineMetric label="Active Work Orders" value={String(activeWorkOrders.length)} />
          <InlineMetric label="Overdue Work Orders" value={String(overdueWorkOrders.length)} tone={overdueWorkOrders.length > 0 ? "warning" : "default"} to="/work-orders" />
          <InlineMetric label="Active Projects" value={String(activeProjects.length)} />
          <InlineMetric label="Active Team Members" value={String(activeTeamMembers.length)} to="/hr/employees" />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 border-t border-border/60 pt-6">
        <Panel>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground/70 mb-3">
            <ClipboardList className="w-4 h-4" />
            Work Orders by Status
          </div>
          <div className="space-y-2.5">
            {statusCounts.map((s) => (
              <div key={s.status} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <StatusBadge value={s.status} />
                  <span className="font-medium">{s.count}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(s.count / maxStatusCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground/70 mb-3">
            <UsersRound className="w-4 h-4" />
            Workforce by Department
          </div>
          <div className="space-y-2">
            {[...departmentCounts.entries()].map(([department, count]) => (
              <div key={department} className="flex items-center justify-between text-sm">
                <span>{department}</span>
                <span className="font-medium">{count}</span>
              </div>
            ))}
            <Link to="/hr/employees" className="text-xs text-muted-foreground hover:text-foreground inline-block pt-1">
              View all employees →
            </Link>
          </div>
        </Panel>
      </div>

      {overdueWorkOrders.length > 0 && (
        <Panel className="border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2 text-sm font-medium text-destructive mb-2">
            <AlertTriangle className="w-4 h-4" />
            Overdue Work Orders
          </div>
          <div className="space-y-2">
            {overdueWorkOrders.slice(0, 6).map((w) => (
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

      <Panel className="bg-sand/40 border-sand">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-sand-foreground flex-shrink-0 mt-0.5" />
          <p className="text-sm text-sand-foreground">
            Financial/cost overview (revenue, outstanding invoices) isn't shown here -- no invoicing or accounting data is wired up on the frontend yet
            (<code>sales.invoices</code>/<code>quotations</code> have backend APIs but no frontend client exists to read them). Adding a cost widget here
            would mean fabricating numbers rather than reading real data.
          </p>
        </div>
      </Panel>
    </div>
  );
}
