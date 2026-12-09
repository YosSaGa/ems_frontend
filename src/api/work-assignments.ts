// Maps to /work-assignments -- hr.work_assignments. Exactly one of
// projectId/workOrderId/scheduledJobId/taskId identifies what the employee
// is assigned to (DATABASE_V3.md §31); enforced by the backend's
// assertExactlyOneWorkTarget + a DB CHECK, not re-validated here.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type WorkAssignment = {
  id: string;
  teamMemberId: string;
  projectId: string | null;
  workOrderId: string | null;
  scheduledJobId: string | null;
  taskId: string | null;
  isPrimary: boolean;
  assignmentRole: string | null;
  notes: string | null;
  assignedAt: string;
  assignedBy: string | null;
  createdAt: string;
};

export type CreateWorkAssignmentInput = {
  teamMemberId: string;
  projectId?: string;
  workOrderId?: string;
  scheduledJobId?: string;
  taskId?: string;
  isPrimary?: boolean;
  assignmentRole?: string;
  notes?: string;
  assignedBy?: string;
};

export type WorkAssignmentFilter = {
  teamMemberId?: string;
  projectId?: string;
  workOrderId?: string;
  scheduledJobId?: string;
  // [My Work filtering fix] Backend-side equivalent of "Assigned Work
  // means assigned AND not completed" -- excludes assignments whose
  // workOrderId points at a `completed` Work Order, so MyWorkPage doesn't
  // have to fetch the full list and hide rows client-side.
  excludeCompletedWorkOrders?: boolean;
};

const WORK_ASSIGNMENTS_KEY = ["work-assignments"] as const;

function toQuery(filter?: WorkAssignmentFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.teamMemberId) params.set("teamMemberId", filter.teamMemberId);
  if (filter.projectId) params.set("projectId", filter.projectId);
  if (filter.workOrderId) params.set("workOrderId", filter.workOrderId);
  if (filter.scheduledJobId) params.set("scheduledJobId", filter.scheduledJobId);
  if (filter.excludeCompletedWorkOrders) params.set("excludeCompletedWorkOrders", "true");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function useWorkAssignments(filter?: WorkAssignmentFilter) {
  return useQuery({
    queryKey: [...WORK_ASSIGNMENTS_KEY, filter],
    queryFn: () => apiClient.get<WorkAssignment[]>(`/work-assignments${toQuery(filter)}`),
  });
}

export function useCreateWorkAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkAssignmentInput) => apiClient.post<WorkAssignment>("/work-assignments", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_ASSIGNMENTS_KEY }),
  });
}

export function useDeleteWorkAssignment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/work-assignments/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_ASSIGNMENTS_KEY }),
  });
}
