// Maps to /work-orders/scheduling -- operations.scheduled_jobs, full CRUD
// as of CreateScheduledJobDto/UpdateScheduledJobDto in ems-backend. Customer
// field-service dispatch -- a distinct, unlinked concept from Work Orders
// (internal maintenance): there is NO work_order_id column on this table in
// schema.sql, so no "linked Work Order" field is exposed here (confirmed by
// reading database/schema.sql directly, not assumed).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const SCHEDULED_JOB_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type ScheduledJobPriority = (typeof SCHEDULED_JOB_PRIORITIES)[number];

export const SCHEDULED_JOB_STATUSES = ["scheduled", "in_progress", "completed", "cancelled", "on_hold"] as const;
export type ScheduledJobStatus = (typeof SCHEDULED_JOB_STATUSES)[number];

export type ScheduledJob = {
  id: string;
  jobNumber: string;
  title: string;
  description: string | null;
  jobType: string;
  priority: ScheduledJobPriority;
  status: ScheduledJobStatus;
  scheduledDate: string;
  scheduledStartTime: string | null;
  scheduledEndTime: string | null;
  actualStartTime: string | null;
  actualEndTime: string | null;
  completionNotes: string | null;
  location: string | null;
  clientId: string | null;
  clientName: string | null;
  projectId: string | null;
  requiredSkills: string[] | null;
  requiredEquipment: string[] | null;
  recurringPattern: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreateScheduledJobInput = {
  jobNumber: string;
  title: string;
  description?: string;
  jobType: string;
  priority?: ScheduledJobPriority;
  status?: ScheduledJobStatus;
  scheduledDate: string;
  scheduledStartTime?: string;
  scheduledEndTime?: string;
  actualStartTime?: string;
  actualEndTime?: string;
  completionNotes?: string;
  location?: string;
  clientId?: string;
  clientName?: string;
  projectId?: string;
  requiredSkills?: string[];
  requiredEquipment?: string[];
  recurringPattern?: string;
  createdBy: string;
};

export type UpdateScheduledJobInput = Omit<CreateScheduledJobInput, 'createdBy'>;

const SCHEDULED_JOBS_KEY = ["scheduled-jobs"] as const;

export function useScheduledJobs() {
  return useQuery({
    queryKey: SCHEDULED_JOBS_KEY,
    queryFn: () => apiClient.get<ScheduledJob[]>("/work-orders/scheduling"),
  });
}

export function useScheduledJob(id: string | undefined) {
  return useQuery({
    queryKey: [...SCHEDULED_JOBS_KEY, id],
    queryFn: () => apiClient.get<ScheduledJob>(`/work-orders/scheduling/${id}`),
    enabled: !!id,
  });
}

export function useCreateScheduledJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateScheduledJobInput) => apiClient.post<ScheduledJob>("/work-orders/scheduling", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY }),
  });
}

export function useUpdateScheduledJob(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<UpdateScheduledJobInput>) => apiClient.patch<ScheduledJob>(`/work-orders/scheduling/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY }),
  });
}

export function useDeleteScheduledJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/work-orders/scheduling/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SCHEDULED_JOBS_KEY }),
  });
}
