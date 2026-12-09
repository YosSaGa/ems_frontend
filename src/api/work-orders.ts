// Maps to /work-orders -- operations.work_orders, full CRUD as of
// CreateWorkOrderDto/UpdateWorkOrderDto in ems-backend. `number` is a
// required, client-supplied field (no server-side auto-numbering exists in
// this app, unlike the old Convex system -- see the DTO's own comment).
//
// [Project -> Work Order -> Schedule workflow] `projectId` is now required
// (a Work Order belongs to exactly one Project) and `scheduleStart`/
// `scheduleEnd` replace the old single `scheduledDate` -- this Work Order's
// own planned time window, defaulted from the chosen Project's
// start/due dates by the create form but always editable. `billable` is
// new. `scheduleStart >= Project.startDate` is enforced server-side
// (operations.guard_work_order_schedule()), never assumed here.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const WORK_ORDER_TYPES = [
  "maintenance",
  "repair",
  "inspection",
  "installation",
  "other",
  "service",
  "rebuild",
  "additional_work",
] as const;
export type WorkOrderType = (typeof WORK_ORDER_TYPES)[number];

export const WORK_ORDER_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type WorkOrderPriority = (typeof WORK_ORDER_PRIORITIES)[number];

export const WORK_ORDER_STATUSES = ["open", "in_progress", "on_hold", "completed", "cancelled"] as const;
export type WorkOrderStatus = (typeof WORK_ORDER_STATUSES)[number];

export const JOB_SYSTEMS = [
  "others",
  "electrical_electronic",
  "generator_power",
  "water_maker",
  "plumbing",
  "cooling",
  "cleaning",
  "engine_room_pumps_auxiliary",
] as const;

export type JobSystem = (typeof JOB_SYSTEMS)[number];

export type WorkOrder = {
  id: string;
  number: string;
  title: string;
  description: string | null;
  type: WorkOrderType;
  jobSystem: JobSystem | null; // ← เพิ่ม
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  assetId: string | null;
  projectId: string;
  assignedTo: string | null;
  requestedBy: string | null;
  scheduleStart: string;
  scheduleEnd: string;
  billable: boolean;
  completedDate: string | null;
  estimatedHours: string | null;
  actualHours: string | null;
  estimatedCost: string | null;
  actualCost: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  progress: number | null;
  technicians: { id: string; name: string }[];
};

export type CreateWorkOrderInput = {
  number: string;
  title: string;
  description?: string;
  type: WorkOrderType;
  priority?: WorkOrderPriority;
  status?: WorkOrderStatus;
  assetId?: string;
  projectId: string;
  assignedTo?: string;
  // [Multi-technician assignment] hr.team_members ids to assign via
  // hr.work_assignments -- what TechnicianMultiSelect produces. Replaces
  // typing a raw `assignedTo` uuid; that field above is kept only for
  // backward compatibility (see CreateWorkOrderDto's own comment) and is
  // no longer set by the create/edit forms.
  technicianIds?: string[];
  requestedBy?: string;
  scheduleStart: string;
  scheduleEnd: string;
  billable?: boolean;
  completedDate?: string;
  estimatedHours?: number;
  actualHours?: number;
  estimatedCost?: number;
  // actualCost is intentionally not settable here -- it's fully DB-computed
  // from job parts (operations.recompute_work_order_actual_cost()). Read it
  // from the WorkOrder type above, never send it in a create/update.
  notes?: string;
  createdBy: string;
  jobSystem?: JobSystem | null;
};

export type UpdateWorkOrderInput = Omit<CreateWorkOrderInput, 'createdBy'>;

const WORK_ORDERS_KEY = ["work-orders"] as const;

export function useWorkOrders() {
  return useQuery({
    queryKey: WORK_ORDERS_KEY,
    queryFn: () => apiClient.get<WorkOrder[]>("/work-orders"),
  });
}

export function useWorkOrder(id: string | undefined) {
  return useQuery({
    queryKey: [...WORK_ORDERS_KEY, id],
    queryFn: () => apiClient.get<WorkOrder>(`/work-orders/${id}`),
    enabled: !!id,
  });
}

export function useCreateWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkOrderInput) => apiClient.post<WorkOrder>("/work-orders", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_ORDERS_KEY }),
  });
}

export function useUpdateWorkOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<UpdateWorkOrderInput>) => apiClient.patch<WorkOrder>(`/work-orders/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_ORDERS_KEY }),
  });
}

export function useDeleteWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/work-orders/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_ORDERS_KEY }),
  });
}
