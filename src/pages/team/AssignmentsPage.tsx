import { useState } from "react";
import { toast } from "sonner";
import { ClipboardList, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { AssignmentFormDialog } from "./_components/AssignmentFormDialog.tsx";
import { useWorkAssignments, useDeleteWorkAssignment, type WorkAssignment } from "@/api/work-assignments.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { useProjects } from "@/api/projects.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useScheduledJobs } from "@/api/scheduled-jobs.ts";
import { describeWorkTarget } from "@/lib/work-target.ts";
import { ApiError } from "@/api/client.ts";

export default function AssignmentsPage() {
  const { data: assignments, isLoading, isError, error, refetch } = useWorkAssignments();
  const { data: teamMembers } = useTeamMembers();
  const { data: projects } = useProjects();
  const { data: workOrders } = useWorkOrders();
  const { data: scheduledJobs } = useScheduledJobs();
  const deleteAssignment = useDeleteWorkAssignment();
  const lookups = { projects, workOrders, scheduledJobs };

  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkAssignment | null>(null);

  const memberName = (id: string) => teamMembers?.find((m) => m.id === id)?.name ?? id;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAssignment.mutateAsync(deleteTarget.id);
      toast.success("Assignment removed");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to remove assignment");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Team Assignments"
        description="Who's assigned to which Project, Work Order, or Scheduled Job -- every employee, not just technicians."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Assign Work
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load assignments</ErrorStateTitle>
                <ErrorStateDescription>{error instanceof ApiError ? error.message : "Check that ems-backend is running."}</ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : !assignments || assignments.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardList />
                </EmptyMedia>
                <EmptyTitle>No assignments yet</EmptyTitle>
                <EmptyDescription>Assign an employee to a Project, Work Order, or Scheduled Job to get started.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setFormOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Assign Work
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Work Item</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Primary</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((a) => {
                  const desc = describeWorkTarget(a, lookups);
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{memberName(a.teamMemberId)}</TableCell>
                      <TableCell className="text-sm">
                        {desc?.kind}: {desc?.label}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{a.assignmentRole ?? "—"}</TableCell>
                      <TableCell className="text-sm">{a.isPrimary ? "Yes" : "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{new Date(a.assignedAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon-sm" onClick={() => setDeleteTarget(a)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AssignmentFormDialog open={formOpen} onOpenChange={setFormOpen} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Remove this assignment?"
        description="The employee will no longer see this work item under My Work. Existing work sessions/progress updates aren't affected."
        confirmLabel="Remove"
        destructive
        loading={deleteAssignment.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
