import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Search, MoreHorizontal, Pencil, Trash2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { WorkOrderFormDialog } from "./_components/WorkOrderFormDialog.tsx";
import { useWorkOrders, useDeleteWorkOrder, type WorkOrder } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { ApiError } from "@/api/client.ts";

export default function WorkOrdersPage() {
  const { data: workOrders, isLoading, isError, error, refetch } = useWorkOrders();
  const { data: projects } = useProjects();
  const deleteWorkOrder = useDeleteWorkOrder();
  const projectName = (projectId: string) => projects?.find((p) => p.id === projectId)?.name ?? projectId;

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<WorkOrder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkOrder | null>(null);

  const filtered = useMemo(() => {
    if (!workOrders) return [];
    const q = search.trim().toLowerCase();
    if (!q) return workOrders;
    return workOrders.filter((w) => w.number.toLowerCase().includes(q) || w.title.toLowerCase().includes(q));
  }, [workOrders, search]);

  const handleEdit = (wo: WorkOrder) => {
    setEditTarget(wo);
    setFormOpen(true);
  };

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditTarget(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteWorkOrder.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.number}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete work order");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      {/* [Entry-point rules -- single WO creation entry point] "Work Order
          creation removed from everywhere except /project" -- every Work
          Order already requires a Project (WorkOrderFormDialog's schema:
          projectId is not optional), so there's no legitimate project-less
          Work Order this removal would strand. The standalone "New Work
          Order" button that used to live here (both in the header and the
          empty state below) is gone; creating one now only happens from
          that Project's own page (ProjectDetailPage's own "New Work
          Order" button, presetProjectId locked in). Editing an existing
          Work Order is unaffected -- still opens WorkOrderFormDialog from
          here, same as before. */}
      <PageHeader
        title="Work Orders"
        description="Internal maintenance/repair/installation work -- distinct from customer-dispatched Scheduled Jobs. Created from a Project's own page."
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by number or title..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent>
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load work orders</ErrorStateTitle>
                <ErrorStateDescription>{error instanceof ApiError ? error.message : "Check that ems-backend is running."}</ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardList />
                </EmptyMedia>
                <EmptyTitle>No work orders found</EmptyTitle>
                <EmptyDescription>{search ? "Try a different search." : "Create one from a Project's own page to get started."}</EmptyDescription>
              </EmptyHeader>
              {!search && (
                <EmptyContent>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/projects">
                      <ArrowRight className="w-4 h-4 mr-2" />
                      Go to Projects
                    </Link>
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          </CardContent>
        </Card>
      ) : (
        // [v28 -- UX restructure] "Important information should be
        // visually prioritized instead of putting everything into dense
        // tables" -- an 8-column table (Number/Title/Project/Billable/
        // Schedule Start/End/Status/actions) is exactly that; each Work
        // Order is now a card with its status as the dominant visual
        // element, everything else as supporting detail underneath.
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((wo) => (
            <Card key={wo.id} className="relative">
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/work-orders/${wo.id}`} className="min-w-0 group">
                    <div className="font-semibold text-sm flex items-center gap-1 group-hover:underline">
                      {wo.number}
                      <ArrowRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                    </div>
                    <div className="text-sm text-muted-foreground truncate mt-0.5">{wo.title}</div>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" className="flex-shrink-0 -mt-1 -mr-1">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(wo)}>
                        <Pencil className="w-4 h-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(wo)}>
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <StatusBadge value={wo.status} />
                  <StatusBadge value={wo.billable ? "billable" : "non_billable"} />
                </div>

                <div className="text-xs text-muted-foreground space-y-0.5 pt-1 border-t">
                  <div className="pt-1.5">{projectName(wo.projectId)}</div>
                  <div>
                    {wo.scheduleStart} → {wo.scheduleEnd}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <WorkOrderFormDialog open={formOpen} onOpenChange={handleFormOpenChange} workOrder={editTarget} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.number}"?`}
        description="Any attached job parts are deleted with it (cascade); any technician reports referencing it just lose the reference."
        confirmLabel="Delete"
        destructive
        loading={deleteWorkOrder.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
