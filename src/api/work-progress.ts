// Maps to /work-progress-updates -- hr.work_progress_updates. Append-only:
// create + read, no update/remove (mirrors the backend, which has no
// PATCH/DELETE route because the DB trigger would reject them anyway).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type WorkProgressUpdate = {
  id: string;
  teamMemberId: string;
  projectId: string | null;
  workOrderId: string | null;
  scheduledJobId: string | null;
  taskId: string | null;
  progressPercent: number | null;
  status: string | null;
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  createdBy: string;
};

export type CreateWorkProgressInput = {
  teamMemberId: string;
  projectId?: string;
  workOrderId?: string;
  scheduledJobId?: string;
  taskId?: string;
  progressPercent?: number;
  status?: string;
  notes?: string;
  createdBy: string;
};

export type WorkProgressFilter = { teamMemberId?: string };

const WORK_PROGRESS_KEY = ["work-progress-updates"] as const;

export function useWorkProgressUpdates(filter?: WorkProgressFilter) {
  return useQuery({
    queryKey: [...WORK_PROGRESS_KEY, filter],
    queryFn: () =>
      apiClient.get<WorkProgressUpdate[]>(`/work-progress-updates${filter?.teamMemberId ? `?teamMemberId=${filter.teamMemberId}` : ""}`),
  });
}

export function useCreateWorkProgressUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkProgressInput) => apiClient.post<WorkProgressUpdate>("/work-progress-updates", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_PROGRESS_KEY }),
  });
}
