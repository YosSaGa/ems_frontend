import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, History } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { useWorkSessions, type WorkSession } from "@/api/work-sessions.ts";
import { useWorkProgressUpdates } from "@/api/work-progress.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { useTechnicianReports } from "@/api/technician-reports.ts";
import { formatDateTime } from "@/lib/datetime.ts";

// [v17 -- Multi-session Job Workflow] "1 Work Order can have MANY Work
// Sessions... every session must remain permanently visible as historical
// work activity... show whether a Technician Report exists and provide
// access to it according to the user's permissions." Embedded on the Work
// Order detail page (reused, not a new page) so technicians AND
// Managers/Admins see the exact same complete history -- there is no
// separate role-scoped view here since hr.work_sessions itself has no
// per-technician privacy rule, unlike Technician Reports (which stays
// correctly scoped by whatever the caller's own useTechnicianReports()
// already returns -- an admin sees every report's link, a technician only
// sees a link for their own).
export function WorkSessionHistorySection({ workOrderId }: { workOrderId: string }) {
  const { data: sessions, isLoading } = useWorkSessions({ workOrderId });
  const { data: teamMembers } = useTeamMembers();
  const { data: progressUpdates } = useWorkProgressUpdates();
  const { data: reports } = useTechnicianReports();

  // Oldest first, so "Session 1" really is the first visit -- matches the
  // brief's own worked example exactly (Session 1 -> 2 -> 3 in date order).
  const ordered = useMemo(() => [...(sessions ?? [])].sort((a, b) => new Date(a.checkInAt).getTime() - new Date(b.checkInAt).getTime()), [sessions]);

  const technicianName = (teamMemberId: string) => teamMembers?.find((t) => t.id === teamMemberId)?.name ?? teamMemberId;

  // Progress updates have no session_id of their own (per-session history
  // is reconstructed from timing, not a new relationship) -- a technician's
  // own update for this Work Order that occurred during this exact
  // session's open window belongs to it.
  const progressSummaryFor = (session: WorkSession) => {
    const start = new Date(session.checkInAt).getTime();
    const end = session.checkOutAt ? new Date(session.checkOutAt).getTime() : Date.now();
    const matches = (progressUpdates ?? []).filter((p) => {
      if (p.workOrderId !== workOrderId || p.teamMemberId !== session.teamMemberId) return false;
      const at = new Date(p.occurredAt).getTime();
      return at >= start && at <= end;
    });
    if (matches.length === 0) return null;
    const latest = matches.reduce((a, b) => (new Date(a.occurredAt) > new Date(b.occurredAt) ? a : b));
    return { count: matches.length, latest };
  };

  const reportFor = (session: WorkSession) => (reports ?? []).find((r) => r.workSessionId === session.id) ?? null;

  if (isLoading) {
    return <Skeleton className="h-32 w-full rounded-lg" />;
  }

  if (ordered.length === 0) {
    return <p className="text-sm text-muted-foreground py-4">No Work Sessions recorded against this Work Order yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Session</TableHead>
            <TableHead>Technician</TableHead>
            <TableHead>Check In</TableHead>
            <TableHead>Check Out</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Session Status</TableHead>
            <TableHead>Job Status at Checkout</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Report</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ordered.map((s, i) => {
            const progress = progressSummaryFor(s);
            const report = reportFor(s);
            const isActive = !s.checkOutAt;
            return (
              <TableRow key={s.id}>
                <TableCell className="font-medium text-sm whitespace-nowrap">
                  Session {i + 1}
                  {isActive && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">(current)</span>
                  )}
                </TableCell>
                <TableCell className="text-sm">{technicianName(s.teamMemberId)}</TableCell>
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(s.checkInAt)}</TableCell>
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDateTime(s.checkOutAt)}
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {s.durationMinutes ? `${(Number(s.durationMinutes) / 60).toFixed(1)}h` : "—"}
                </TableCell>
                <TableCell>
                  <StatusBadge value={s.status} />
                </TableCell>
                <TableCell>
                  {s.jobStatusAtCheckout ? <StatusBadge value={s.jobStatusAtCheckout} /> : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="text-xs max-w-[220px]">
                  {progress ? (
                    <span title={progress.latest.notes ?? undefined}>
                      {progress.count} update{progress.count > 1 ? "s" : ""}
                      {progress.latest.progressPercent !== null && ` · ${progress.latest.progressPercent}%`}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {report ? (
                    <Link to={`/reports/${report.id}`} className="inline-flex items-center gap-1 text-xs hover:underline">
                      Created
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ) : isActive ? (
                    <span className="text-xs text-muted-foreground">Session open</span>
                  ) : (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <History className="w-3 h-3" />
                      None yet
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
