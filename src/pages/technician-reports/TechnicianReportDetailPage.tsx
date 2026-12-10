import { useState } from "react";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { JobPartsSection } from "@/components/shared/JobPartsSection.tsx";
import { AuthenticatedImage } from "@/components/shared/AuthenticatedImage.tsx";
import { TechnicianReportForm } from "./_components/TechnicianReportForm.tsx";
import { OfficeReportForm } from "./_components/OfficeReportForm.tsx";
import { useTechnicianReport, useDeleteTechnicianReport, type TechnicianReport } from "@/api/technician-reports.ts";
import { useProject } from "@/api/projects.ts";
import { useWorkOrder } from "@/api/work-orders.ts";
import { usePendingReports } from "@/api/work-sessions.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { useMyTeamMember } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">{label}</div>
      <div className="text-sm font-medium text-[#0b1e36] mt-1 tabular-nums">{value ?? "—"}</div>
    </div>
  );
}

// [Technician-report flow redesign, Part 1] This one page now serves THREE
// cases, replacing the old modal dialog entirely (deleted --
// TechnicianReportFormDialog.tsx no longer exists, per the task's own
// "don't leave orphaned code" instruction):
//   - /reports/new (no :id) -- always the editable form. ([/reports rework]
//     renamed from /technician-reports -- old links still work via a
//     redirect in App.tsx, this page itself only ever uses the new path.)
//   - /reports/:id, viewer can self-edit (v76's canSelfEditOwnDraft) or
//     holds technician_reports.update -- the SAME form, pre-filled, in
//     place of what used to be a separate read-only detail view + a
//     separate "Edit" modal.
//   - /reports/:id, anything else (locked/not-own) -- the original
//     read-only detail view, minus the two blocks Part 3 removed.
export default function TechnicianReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isNew = !id;
  const presetWorkOrderId = searchParams.get("workOrderId") ?? undefined;
  const presetWorkSessionId = searchParams.get("workSessionId") ?? undefined;
  // [Office reports as Daily Task Reports] `?projectId=...` used to be a
  // second, dedicated entry point into OfficeReportForm (a "Write Report"
  // link against a real Project assignment, MyWorkPage.tsx) -- an office
  // report no longer targets a Project at all, so that preset has nothing
  // left to do here; deliberately not read anymore. A stray old link/
  // bookmark still lands here harmlessly (falls into the same is_technician
  // default-entry branch as no params at all). MyWorkPage.tsx's own
  // "Write Report" button no longer sends this param at all (removed once
  // confirmed genuinely dead -- see PROGRESS_LOG.md).

  const { data: report, isLoading } = useTechnicianReport(id);
  const { data: reportProject } = useProject(report?.projectId ?? undefined);
  const { data: reportWorkOrder } = useWorkOrder(report?.workOrderId ?? undefined);
  const deleteReport = useDeleteTechnicianReport();
  const { hasPermission } = useCurrentUser();
  const { me, isLoading: meLoading } = useMyTeamMember();
  const canManageAll = hasPermission("technician_reports.update");
  const canDelete = hasPermission("technician_reports.delete");
  const canSelfEditOwnDraft = !!report && !!me && report.technicianId === me.id && report.status === "draft";
  const canEdit = canManageAll || canSelfEditOwnDraft;

  // [Part 2 -- offer the next pending report] Same query MyWorkPage's
  // "Reports to Write" card already uses -- reused here, not re-derived.
  // Note: this returns every one of the technician's pending sessions, not
  // literally filtered to "today" the way the task's own wording implied
  // -- findPendingReports() (ems-backend) has no date filter at all
  // (confirmed against its current implementation); in practice this is
  // almost always same-day anyway (a technician just finished a session),
  // and adding a new day-filter to that query wasn't one of the two
  // explicit backend changes this task asked for (Part 7), so it wasn't
  // added here either -- flagged rather than silently narrowed.
  const { data: pendingSessions } = usePendingReports(me?.id);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [nextReportPrompt, setNextReportPrompt] = useState<{ workOrderId?: string; workSessionId: string } | null>(null);

  const handleDelete = async () => {
    if (!report) return;
    try {
      await deleteReport.mutateAsync(report.id);
      toast.success(`Deleted "${report.reportNumber}"`);
      navigate("/reports");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete technician report");
    }
  };

  // [Part 1] A successful CREATE lands the technician on their new report's
  // own URL -- now in edit mode (it's their own fresh draft), with Save &
  // Submit available, instead of just closing a modal back to wherever it
  // was opened from. A successful UPDATE (editing an existing report) has
  // nowhere new to go by default -- react-query's own cache update is what
  // refreshes the page in place.
  //
  // [Save & Submit merge] The separate "Submit Report" button/confirm-
  // dialog that used to live on this page is gone -- TechnicianReportForm's
  // one button now does create-or-update AND submit in the same request
  // whenever mergeSaveSubmit is true (isNew, or canSelfEditOwnDraft below).
  // What that old button's own onSuccess handler used to do (offer the
  // next pending report, or send the technician back to My Work) now runs
  // from here instead, keyed off the saved report's own resulting status
  // rather than a separate submit-specific callback -- same behavior,
  // triggered by the same underlying event (a save that resulted in
  // 'submitted'), just no longer requiring a second button to get there.
  const handleSaved = (saved: TechnicianReport) => {
    if (isNew) {
      navigate(`/reports/${saved.id}`, { replace: true });
      return;
    }
    if (saved.status === "submitted") {
      const remaining = (pendingSessions ?? []).filter((s) => s.id !== saved.workSessionId);
      if (remaining.length > 0) {
        setNextReportPrompt({ workOrderId: remaining[0].workOrderId ?? undefined, workSessionId: remaining[0].id });
      } else {
        navigate("/my-work");
      }
    }
  };

  const goToNextReport = () => {
    if (!nextReportPrompt) return;
    const params = new URLSearchParams();
    if (nextReportPrompt.workOrderId) params.set("workOrderId", nextReportPrompt.workOrderId);
    params.set("workSessionId", nextReportPrompt.workSessionId);
    navigate(`/reports/new?${params.toString()}`);
  };

  // [/reports rework -- default-entry branch] No Work-Order preset (the
  // plain "New Report" button, the redirected bare /technician-reports/new,
  // or a now-inert ?projectId= link -- see this component's own comment
  // above) -- this used to fall through unconditionally to
  // TechnicianReportForm regardless of who was asking, which was v98's own
  // confirmed root cause of the office-report confusion. Branches on the
  // caller's own is_technician (deliberately, not access_scope -- Work
  // Orders are practically never assigned to office staff regardless of
  // access_scope, so the simpler flag is the right one for this specific
  // branch). The explicit ?workOrderId= deep link below still takes
  // priority, unchanged -- this only decides the no-Work-Order default.
  if (isNew && !presetWorkOrderId) {
    if (meLoading) {
      return (
        <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-96 w-full rounded-lg" />
        </div>
      );
    }
    // [No team_members row] Mirrors v98's decision for the create
    // endpoint itself (an explicit reject, not a silent bypass) -- this
    // page shouldn't be reachable by a genuine non-human account in
    // practice, and there's no form that makes sense to guess for one.
    if (!me) {
      return (
        <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
          <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Reports
          </Link>
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">
              No employee profile is linked to this account -- a Report can only be created by a real employee.
            </CardContent>
          </Card>
        </div>
      );
    }
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Reports
        </Link>
        {/* [Office reports as Daily Task Reports] Title reflects which form
            is about to render -- "reads as a daily task report, not a
            lighter technician report" per the task's own framing; the
            underlying route/page stays the same either way. */}
        <h1 className="text-2xl font-bold tracking-tight">{me.isTechnician ? "New Report" : "New Daily Task Report"}</h1>
        {me.isTechnician ? (
          <>
            <TechnicianReportForm mergeSaveSubmit onSaved={handleSaved} onCancel={() => navigate(-1)} />
            <Card>
              <CardContent className="pt-6 text-sm text-muted-foreground">
                No Work Session is linked to this report yet, so job parts can't be scoped here until it's saved with a Work Order.
              </CardContent>
            </Card>
          </>
        ) : (
          <OfficeReportForm mergeSaveSubmit onSaved={handleSaved} onCancel={() => navigate(-1)} />
        )}
      </div>
    );
  }

  if (isNew) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
        <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Back to Reports
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">New Technician Report</h1>
        <TechnicianReportForm presetWorkOrderId={presetWorkOrderId} presetWorkSessionId={presetWorkSessionId} mergeSaveSubmit onSaved={handleSaved} onCancel={() => navigate(-1)} />
        {/* [Session-scoped job parts] Now scoped by work_session_id, which
            (unlike technician_report_id) already exists from check-in --
            no more "save first" placeholder when a session is known. Only
            the true no-session path (the rare plain "New Report" button,
            no checkout/session context at all) still has nothing to scope
            by until the report is saved -- see PROGRESS_LOG.md for the
            job_parts.work_session_id migration this unblocks.
            [Entry-point rules] The embedded "Add Job Part" affordance this
            section used to expose is gone -- creation always happens from
            /job-parts now (allowCreate explicitly false below), per the
            task's "Job Parts creation removed from everywhere except
            /job-parts" rule. In its place, a deep-link straight into that
            Work Order's already-expanded row on /job-parts.
            [Technician report simplification, B5] Row actions
            (Return/Cancel) DO still show here -- a brand-new report is
            always a live, not-yet-submitted context (equivalent to draft),
            and B5's lock is specifically "once submitted," not "never
            editable at all." Only Add moves to /job-parts; acting on an
            already-issued part during the same live session stays here. */}
        {presetWorkSessionId ? (
          <Card>
            <CardContent className="pt-6 space-y-3">
              {presetWorkOrderId && (
                <div className="flex justify-end">
                  <Button size="sm" variant="secondary" className="gap-1.5" asChild>
                    <Link to={`/job-parts?workOrderId=${presetWorkOrderId}&openAdd=true`}>
                      Add Job Part
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>
              )}
              <JobPartsSection
                workOrderId={presetWorkOrderId}
                workSessionId={presetWorkSessionId}
                allowCreate={false}
                title="Job Parts"
                description="Material this technician requisitioned or checked out for this session."
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="pt-6 text-sm text-muted-foreground">
              No Work Session is linked to this report yet, so job parts can't be scoped here until it's saved with a Work Order.
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!report) {
    return <div className="p-8 text-center text-muted-foreground">Technician report not found.</div>;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors">
        <ArrowLeft className="w-4 h-4" />
        Back to Reports
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight font-mono" title={report.id}>
              {report.id.slice(0, 8).toUpperCase()}
            </h1>
            <StatusBadge value={report.status} />
          </div>
          <p className="text-muted-foreground mt-1">
            {report.technicianName} · {formatDateTime(report.date)}
          </p>
        </div>
        {/* [Save & Submit merge] The old "Submit Report" button that lived
            here is gone -- TechnicianReportForm's own Save & Submit button
            (rendered below via canEdit) now does the same thing in one
            step whenever canSelfEditOwnDraft is true. */}
        {canDelete && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {canEdit ? (
        report.reportKind === "field" ? (
          <TechnicianReportForm report={report} mergeSaveSubmit={canSelfEditOwnDraft} onSaved={handleSaved} />
        ) : (
          <OfficeReportForm report={report} mergeSaveSubmit={canSelfEditOwnDraft} onSaved={handleSaved} />
        )
      ) : report.reportKind === "office" ? (
        // [Office reports as Daily Task Reports] Branches on the report's
        // own reportKind (the one authoritative signal -- see the field's
        // own comment in api/technician-reports.ts), not on
        // workOrderId/projectId nullability. Status, the time range, and
        // (restored after `v101` briefly cut it) Hours Worked/Overtime
        // Hours -- legitimate to track for anyone regardless of role. Still
        // no Project/Work Order/Work Type/Labor Rate/Location rows AT ALL
        // for this kind, not even as "—" placeholders (those stay removed
        // entirely, not hidden) -- laborRate is still null/uncomputed, so a
        // cost figure has nothing real to be built on. Employee is already
        // shown in the page header above, not repeated here.
        <>
          <Card>
            <CardContent className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Status" value={<StatusBadge value={report.status} />} />
              <Field label="Start Time" value={formatDateTime(report.startTime)} />
              <Field label="End Time" value={formatDateTime(report.endTime)} />
              <Field label="Hours Worked" value={report.hoursWorked !== null ? Number(report.hoursWorked).toFixed(2) : null} />
              <Field label="Overtime Hours" value={report.overtimeHours} />
            </CardContent>
            <Separator />
            <CardContent className="pt-4">
              <div className="text-xs text-muted-foreground mb-1">What did you work on today?</div>
              <p className="text-sm">{report.workDescription}</p>
            </CardContent>
          </Card>

          {report.photos.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-xs text-muted-foreground mb-2">Photos</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {report.photos.map((p, i) => (
                    <div key={i} className="rounded-md border overflow-hidden">
                      <AuthenticatedImage src={p.url} alt={p.caption ?? ""} className="w-full h-24 object-cover" openFullSizeOnClick />
                      {p.caption && <div className="text-xs p-1 truncate">{p.caption}</div>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card>
            <CardContent className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Project" value={report.projectId ? (reportProject?.name ?? report.projectId) : null} />
              <Field
                label="Work Order"
                value={
                  report.workOrderId ? (
                    <Link to={`/work-orders/${report.workOrderId}`} className="hover:underline">
                      {reportWorkOrder ? `${reportWorkOrder.number} — ${reportWorkOrder.title}` : report.workOrderId}
                    </Link>
                  ) : null
                }
              />
              <Field label="Status" value={<StatusBadge value={report.status} />} />
              <Field label="Work Type" value={<span className="capitalize">{report.workType}</span>} />
              <Field label="Hours Worked" value={report.hoursWorked !== null ? Number(report.hoursWorked).toFixed(2) : null} />
              <Field label="Overtime Hours" value={report.overtimeHours} />
              <Field label="Labor Rate" value={report.laborRate ? `$${Number(report.laborRate).toFixed(2)}/hr` : "—"} />
              <Field label="Location" value={report.location} />
            </CardContent>
            <Separator />
            <CardContent className="pt-4">
              <div className="text-xs text-muted-foreground mb-1">Work Description</div>
              <p className="text-sm">{report.workDescription}</p>
            </CardContent>
          </Card>

          {report.photos.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="text-xs text-muted-foreground mb-2">Photos</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {report.photos.map((p, i) => (
                    <div key={i} className="rounded-md border overflow-hidden">
                      <AuthenticatedImage src={p.url} alt={p.caption ?? ""} className="w-full h-24 object-cover" openFullSizeOnClick />
                      {p.caption && <div className="text-xs p-1 truncate">{p.caption}</div>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* [Session-scoped job parts, Part 1] Scoped by work_session_id when
          the report has one (the normal case -- every real creation path
          now links a session) -- this is what shows parts requested mid-
          session, DURING check-in, not just ones added directly from this
          page afterward. Falls back to the old technician_report_id
          scoping only for the rare report with no linked session at all
          (confirmed live: 0 existing job_parts rows had technician_report_id
          set before this change -- see PROGRESS_LOG.md). Never the whole
          Work Order's parts (that's WorkOrderDetailPage's job, not
          duplicated here).
          [Entry-point rules] Add is gone regardless of report status --
          the embedded affordance this section used to expose is replaced
          by the deep-link button below (Job Parts creation only happens
          from /job-parts now).
          [Technician report simplification, B5] Row actions
          (Return/Cancel/Delete) follow the report's OWN status, not
          `canEdit` -- "once a report is submitted (or beyond), no action
          buttons should remain anywhere on it" is an absolute lock tied to
          status, not a permission check (an Admin/HR correction of a
          submitted report still can't act on its Job Parts from here
          either -- the report being locked for editing and its Job Parts
          being locked are the same rule, extended). Still 'draft': the
          same actions available during live creation remain available
          here too. */}
      {/* [Office-employee report flow] No Job Parts section at all for an
          office report -- there is no Work Session for one to be scoped
          by (workOrderId/workSessionId are both always null on this
          path), and office work consumes no material in the first place,
          per the task's own explicit "no Job Parts section at all" scope.
          Nothing analogous to Part 1's submit-lock applies here either,
          for the identical reason: a job_parts row can only ever lock
          against a work_session_id, and this report never has one. */}
      {report.workOrderId && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            {/* [B5] This button lives outside JobPartsSection (it navigates
                away, not an in-place action), so allowCreate={false} on the
                section below doesn't touch it -- gated on report.status
                directly here for the same reason: once submitted, Add is
                gone too, not just Return/Cancel/Delete. */}
            {report.status === "draft" && (
              <div className="flex justify-end">
                <Button size="sm" variant="secondary" className="gap-1.5" asChild>
                  <Link to={`/job-parts?workOrderId=${report.workOrderId}&openAdd=true`}>
                    Add Job Part
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </Button>
              </div>
            )}
            <JobPartsSection
              {...(report.workSessionId
                ? { workOrderId: report.workOrderId ?? undefined, workSessionId: report.workSessionId }
                : { technicianReportId: report.id })}
              allowCreate={false}
              readOnly={report.status !== "draft"}
              title="Job Parts"
              description="Material this technician requisitioned or checked out for this session."
            />
          </CardContent>
        </Card>
      )}

      {/* [Office reports as Daily Task Reports] This whole card is a cost
          breakdown -- parts cost, labor cost, total cost -- none of which
          apply to an office report at all (it has no Job Parts, no
          hoursWorked/laborRate to derive a labor cost from). Showing it
          with every figure at a meaningless $0.00 would be exactly the
          "technician timesheet with blanks papered over" look this
          redesign is fixing, so it's gated the same way as the Field grid
          above: shown only for 'field'-kind reports, not present at all
          (not zeroed) for 'office'-kind ones. */}
      {report.reportKind === "field" && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="outline">Server-derived</Badge>
              <span className="text-xs text-muted-foreground">
                Parts cost rolls up from attached Job Parts above; total cost = parts cost + (hours worked × labor rate). Neither is ever editable here.
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <Field label="Total Parts Cost" value={`$${Number(report.totalPartsCost).toFixed(2)}`} />
              </div>
              <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <Field label="Total Customer Parts Price" value={`$${Number(report.totalCustomerPartsPrice).toFixed(2)}`} />
              </div>
              <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <Field label="Labor Cost" value={report.laborCost !== null ? `$${Number(report.laborCost).toFixed(2)}` : "—"} />
              </div>
              <div className="rounded-lg border border-[#0f766e]/25 bg-[#0f766e]/[0.04] p-3">
                <Field label="Total Cost" value={report.totalCost !== null ? `$${Number(report.totalCost).toFixed(2)}` : "—"} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${report.reportNumber}"?`}
        description="Any attached job parts are deleted with it (cascade)."
        confirmLabel="Delete"
        destructive
        loading={deleteReport.isPending}
        onConfirm={handleDelete}
      />
      {/* [Part 2] Shown right after a successful submit -- not a generic
          toast, a real choice between writing the next pending report or
          going back to My Work. */}
      <Dialog open={!!nextReportPrompt} onOpenChange={(open) => !open && setNextReportPrompt(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Report submitted</DialogTitle>
            <DialogDescription>You have another completed session without a report yet.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-between">
            <Button variant="ghost" onClick={() => navigate("/my-work")}>
              Back to My Work
            </Button>
            <Button className="gap-1.5" onClick={goToNextReport}>
              Next Report
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
