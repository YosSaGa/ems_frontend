import { useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Trash2, ArrowRight, ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Separator } from "@/components/ui/separator.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { ProjectFormDialog } from "./_components/ProjectFormDialog.tsx";
import { ProjectPartsSummarySection } from "@/components/shared/ProjectPartsSummarySection.tsx";
import { ProjectStockActivitySection } from "@/components/shared/ProjectStockActivitySection.tsx";
import { WorkOrderFormDialog } from "@/pages/work-orders/_components/WorkOrderFormDialog.tsx";
import { useProject, useDeleteProject } from "@/api/projects.ts";
import { useClients } from "@/api/clients.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { ApiError } from "@/api/client.ts";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value ?? "—"}</div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading } = useProject(id);
  const { data: clients } = useClients();
  const { data: allWorkOrders } = useWorkOrders();
  const deleteProject = useDeleteProject();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // [Entry-point rules -- single WO creation entry point] "A Work Order is
  // created by choosing a project and adding it from that project's own
  // page" -- this page had no create affordance for one at all before
  // this round (only a list of already-linked ones); WorkOrdersPage's own
  // standalone "New Work Order" button is what's being removed in favor
  // of this one, not replaced by it -- editing an existing WO still
  // happens from WorkOrdersPage/WorkOrderDetailPage, unchanged.
  const [newWorkOrderOpen, setNewWorkOrderOpen] = useState(false);

  const client = useMemo(() => clients?.find((c) => c.id === project?.clientId), [clients, project]);
  const linkedWorkOrders = useMemo(() => (allWorkOrders ?? []).filter((w) => w.projectId === id), [allWorkOrders, id]);

  const handleDelete = async () => {
    if (!project) return;
    try {
      await deleteProject.mutateAsync(project.id);
      toast.success(`Deleted "${project.name}"`);
      navigate("/projects");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete project");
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

  if (!project) {
    return <div className="p-8 text-center text-muted-foreground">Project not found.</div>;
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="w-4 h-4" />
        Back to Projects
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: project.color }} />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
            {client && <p className="text-muted-foreground">Client: {client.name}</p>}
          </div>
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
          <Field label="Status" value={<StatusBadge value={project.status} />} />
          <Field label="Priority" value={<StatusBadge value={project.priority} />} />
          <Field label="Start Date" value={project.startDate} />
          <Field label="Due Date" value={project.dueDate} />
          <Field label="Budget" value={project.budget ? `$${Number(project.budget).toLocaleString()}` : null} />
          <Field label="Client" value={client?.name ?? (project.clientId ? project.clientId : "None -- internal project")} />
        </CardContent>
        {project.description && (
          <>
            <Separator />
            <CardContent className="pt-4">
              <div className="text-xs text-muted-foreground mb-1">Description</div>
              <p className="text-sm">{project.description}</p>
            </CardContent>
          </>
        )}
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-sm">Work Orders</CardTitle>
          <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => setNewWorkOrderOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            New Work Order
          </Button>
        </CardHeader>
        <CardContent>
          {linkedWorkOrders.length === 0 ? (
            <div className="text-sm text-muted-foreground flex items-center gap-2 py-4">
              <ClipboardList className="w-4 h-4" />
              No work orders linked to this project yet.
            </div>
          ) : (
            <div className="space-y-1">
              {linkedWorkOrders.map((w) => (
                <Link key={w.id} to={`/work-orders/${w.id}`} className="flex items-center justify-between px-3 py-2 rounded-md hover:bg-muted/50 text-sm">
                  <span>
                    {w.number} — {w.title}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    {w.scheduleStart} – {w.scheduleEnd}
                    <StatusBadge value={w.billable ? "billable" : "non_billable"} />
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* [v55 -- Project-level Parts, Stock Activity, Cost & Sales
          Aggregation] Read-only, reuses the same permission-scoped
          `linkedWorkOrders` list built above for the Work Orders card --
          nothing new fetched to determine which Work Orders belong to
          this Project. Omitted entirely when the Project has no linked
          Work Orders (nothing to aggregate). See PROGRESS_LOG.md v55 for
          the full data-source investigation (why job_parts.unit_cost/
          unit_sell_price, not the Sales module or inventory.items
          directly). */}
      {linkedWorkOrders.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <ProjectPartsSummarySection workOrderIds={linkedWorkOrders.map((w) => w.id)} />
          </CardContent>
        </Card>
      )}
      {linkedWorkOrders.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <ProjectStockActivitySection workOrders={linkedWorkOrders.map((w) => ({ id: w.id, number: w.number }))} />
          </CardContent>
        </Card>
      )}

      <ProjectFormDialog open={editOpen} onOpenChange={setEditOpen} project={project} />
      <WorkOrderFormDialog open={newWorkOrderOpen} onOpenChange={setNewWorkOrderOpen} presetProjectId={project.id} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${project.name}"?`}
        description="Its tasks are deleted with it (cascade); Work Orders/Scheduled Jobs referencing it just lose the reference."
        confirmLabel="Delete"
        destructive
        loading={deleteProject.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
