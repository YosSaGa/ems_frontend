import { useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { ScheduledJobFormDialog } from "./_components/ScheduledJobFormDialog.tsx";
import { useScheduledJob, useDeleteScheduledJob } from "@/api/scheduled-jobs.ts";
import { useProjects } from "@/api/projects.ts";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value ?? "—"}</div>
    </div>
  );
}

export default function ScheduledJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: job, isLoading } = useScheduledJob(id);
  const { data: projects } = useProjects();
  const deleteJob = useDeleteScheduledJob();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const project = useMemo(() => projects?.find((p) => p.id === job?.projectId), [projects, job]);

  const handleDelete = async () => {
    if (!job) return;
    try {
      await deleteJob.mutateAsync(job.id);
      toast.success(`Deleted "${job.jobNumber}"`);
      navigate("/scheduled-jobs");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete scheduled job");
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

  if (!job) {
    return <div className="p-8 text-center text-muted-foreground">Scheduled job not found.</div>;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <Link to="/scheduled-jobs" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" />
        Back to Scheduled Jobs
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{job.jobNumber}</h1>
          <p className="text-muted-foreground">{job.title}</p>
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
          <Field label="Status" value={<StatusBadge value={job.status} />} />
          <Field label="Priority" value={<StatusBadge value={job.priority} />} />
          <Field
            label="Project"
            value={project ? <Link to={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : job.projectId ? job.projectId : "None"}
          />
          <Field label="Client" value={job.clientName} />
          <Field label="Scheduled Date" value={job.scheduledDate} />
          <Field label="Scheduled Window" value={job.scheduledStartTime || job.scheduledEndTime ? `${formatDateTime(job.scheduledStartTime)} – ${formatDateTime(job.scheduledEndTime)}` : null} />
          <Field label="Actual Window" value={job.actualStartTime || job.actualEndTime ? `${formatDateTime(job.actualStartTime)} – ${formatDateTime(job.actualEndTime)}` : null} />
          <Field label="Location" value={job.location} />
        </CardContent>
        {job.description && (
          <>
            <Separator />
            <CardContent className="pt-4">
              <div className="text-xs text-muted-foreground mb-1">Description</div>
              <p className="text-sm">{job.description}</p>
            </CardContent>
          </>
        )}
        {job.completionNotes && (
          <CardContent className="pt-0">
            <div className="text-xs text-muted-foreground mb-1">Completion Notes</div>
            <p className="text-sm">{job.completionNotes}</p>
          </CardContent>
        )}
      </Card>

      {/* No "linked Work Order" field: operations.scheduled_jobs has no
          work_order_id column in schema.sql -- Work Orders (internal
          maintenance) and Scheduled Jobs (customer dispatch) are confirmed
          distinct, unlinked concepts. Fabricating a link here would violate
          "use real foreign keys only" -- documented in BACKEND_GAPS.md. */}
      <div className="flex items-start gap-2 text-xs text-muted-foreground rounded-md border border-dashed p-3">
        <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
        <span>
          Scheduled Jobs have no Work Order link -- <code>operations.scheduled_jobs</code> has no <code>work_order_id</code> column in the schema. Work Orders and
          Scheduled Jobs are confirmed distinct, unlinked concepts (see <code>BACKEND_GAPS.md</code>).
        </span>
      </div>

      <ScheduledJobFormDialog open={editOpen} onOpenChange={setEditOpen} job={job} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${job.jobNumber}"?`}
        description="Any technician reports referencing it just lose the reference; any assignee rows are deleted with it (cascade)."
        confirmLabel="Delete"
        destructive
        loading={deleteJob.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
