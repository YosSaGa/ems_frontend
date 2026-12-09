import { useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Trash2, Plus, ArrowRight, HardHat } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { JobPartsSection } from "@/components/shared/JobPartsSection.tsx";
import { WorkSessionHistorySection } from "@/components/shared/WorkSessionHistorySection.tsx";
import { WorkOrderFormDialog } from "./_components/WorkOrderFormDialog.tsx";
import { useWorkOrder, useDeleteWorkOrder } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { useTechnicianReports } from "@/api/technician-reports.ts";
import { useWorkSessions } from "@/api/work-sessions.ts";
import { useMyTeamMember } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value ?? "—"}</div>
    </div>
  );
}

export default function WorkOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: wo, isLoading } = useWorkOrder(id);
  const { data: projects } = useProjects();
  const { data: allReports } = useTechnicianReports();
  const { me } = useMyTeamMember();
  const { data: mySessions } = useWorkSessions(me ? { teamMemberId: me.id, workOrderId: wo?.id } : undefined);
  const deleteWorkOrder = useDeleteWorkOrder();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const project = useMemo(() => projects?.find((p) => p.id === wo?.projectId), [projects, wo]);
  const linkedReports = useMemo(() => (allReports ?? []).filter((r) => r.workOrderId === id), [allReports, id]);

  // [Part 1 -- "New Report" entry point] v77 flagged this as the one
  // preset path missing an explicit workSessionId. useWorkSessions()
  // orders checkInAt DESC (confirmed in work-sessions.service.ts), so the
  // first entry with a non-null checkOutAt is this technician's latest
  // completed session on this Work Order. Falls back to just workOrderId
  // (no session) if none is found -- the destination page's own
  // "missingCompletedSession" validation (unchanged from the old dialog)
  // still catches that case.
  const latestCompletedSessionId = useMemo(() => (mySessions ?? []).find((s) => s.checkOutAt !== null)?.id, [mySessions]);
  const newReportUrl = wo
    ? `/reports/new?${new URLSearchParams({
        workOrderId: wo.id,
        ...(latestCompletedSessionId ? { workSessionId: latestCompletedSessionId } : {}),
      }).toString()}`
    : "#";

  const handleDelete = async () => {
    if (!wo) return;
    try {
      await deleteWorkOrder.mutateAsync(wo.id);
      toast.success(`Deleted "${wo.number}"`);
      navigate("/work-orders");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete work order");
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!wo) {
    return <div className="p-8 text-center text-muted-foreground">Work order not found.</div>;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <Link to="/work-orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" />
        Back to Work Orders
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{wo.number}</h1>
          <p className="text-muted-foreground">{wo.title}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditOpen(true)}>
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Field label="Project" value={project ? <Link to={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : wo.projectId} />
          <Field label="Status" value={<StatusBadge value={wo.status} />} />
          <Field label="Priority" value={<StatusBadge value={wo.priority} />} />
          <Field label="Type" value={<span className="capitalize">{wo.type}</span>} />
          <Field label="Billable" value={<StatusBadge value={wo.billable ? "billable" : "non_billable"} />} />
          <Field label="Schedule Start" value={wo.scheduleStart} />
          <Field label="Schedule End" value={wo.scheduleEnd} />
          <Field label="Completed Date" value={wo.completedDate} />
          <Field label="Estimated Hours" value={wo.estimatedHours} />
          <Field label="Actual Hours" value={wo.actualHours} />
          <Field label="Estimated Cost" value={wo.estimatedCost ? `$${Number(wo.estimatedCost).toFixed(2)}` : "—"} />
          <Field label="Actual Cost" value={wo.actualCost ? `$${Number(wo.actualCost).toFixed(2)}` : "—"} />
          <div className="col-span-2 sm:col-span-4">
            <Field
              label="Technicians"
              value={
                wo.technicians.length === 0 ? (
                  "—"
                ) : (
                  <div className="flex flex-wrap gap-1.5 mt-0.5">
                    {wo.technicians.map((t) => (
                      <Badge key={t.id} variant="secondary">
                        {t.name}
                      </Badge>
                    ))}
                  </div>
                )
              }
            />
          </div>
        </CardContent>
        {wo.description && (
          <>
            <Separator />
            <CardContent className="pt-4">
              <div className="text-xs text-muted-foreground mb-1">Description</div>
              <p className="text-sm">{wo.description}</p>
            </CardContent>
          </>
        )}
        {wo.notes && (
          <CardContent className="pt-0">
            <div className="text-xs text-muted-foreground mb-1">Notes</div>
            <p className="text-sm">{wo.notes}</p>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Work Sessions</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {/* [v17 -- Multi-session Job Workflow] "1 Work Order can have
              MANY Work Sessions... every session must remain permanently
              visible." Complete history, oldest to newest, every
              technician who ever worked this Work Order -- not just the
              current/latest session. */}
          <WorkSessionHistorySection workOrderId={wo.id} />
        </CardContent>
      </Card>

      {/* [Entry-point rules] Read-only here now, with a deep-link into
          /job-parts (the one surviving place a Job Part can be created)
          instead of an embedded Add Job Part affordance -- the query
          params land there with this Work Order's row already expanded
          and the Add dialog already open (JobPartsPage.tsx /
          JobPartsSection's autoOpenCreate). The separate Stock Activity
          Card that used to sit below this one is gone: v78's audit had
          already flagged it as covering the same ground as the Job Parts
          view above (same issue/return events, ledger vs. rolled-up-by-
          part) -- it's now a collapsed-by-default toggle nested inside
          JobPartsSection itself (see that component's own comment for
          what was kept vs. dropped), not a second always-open block here. */}
      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" className="gap-1.5" asChild>
              <Link to={`/job-parts?workOrderId=${wo.id}&openAdd=true`}>
                <Plus className="w-3.5 h-3.5" />
                Add Job Part
              </Link>
            </Button>
          </div>
          <JobPartsSection workOrderId={wo.id} readOnly />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-sm">Technician Reports</CardTitle>
          <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => navigate(newReportUrl)}>
            <Plus className="w-3.5 h-3.5" />
            Add Report
          </Button>
        </CardHeader>
        <CardContent>
          {linkedReports.length === 0 ? (
            <div className="text-sm text-muted-foreground flex items-center gap-2 py-4">
              <HardHat className="w-4 h-4" />
              No technician reports attached to this work order yet.
            </div>
          ) : (
            <div className="space-y-1">
              {linkedReports.map((r) => (
                <Link key={r.id} to={`/reports/${r.id}`} className="flex items-center justify-between px-3 py-2 rounded-md hover:bg-muted/50 text-sm">
                  <span>
                    {r.reportNumber} — {r.technicianName}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <WorkOrderFormDialog open={editOpen} onOpenChange={setEditOpen} workOrder={wo} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${wo.number}"?`}
        description="Any attached job parts are deleted with it (cascade); any technician reports referencing it just lose the reference."
        confirmLabel="Delete"
        destructive
        loading={deleteWorkOrder.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
