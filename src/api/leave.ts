// Maps to /leave -- hr.leave_requests. `type` is the employee's own
// descriptive category; `payrollTreatment` is a SEPARATE decision only a
// reviewer sets at approval time (DATABASE_V3.md §32) -- "the employee
// requesting leave must NOT decide whether the leave is paid or unpaid."
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const LEAVE_TYPES = ["annual", "sick", "unpaid", "maternity", "paternity", "emergency", "other"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_PAYROLL_TREATMENTS = ["paid", "unpaid"] as const;
export type LeavePayrollTreatment = (typeof LEAVE_PAYROLL_TREATMENTS)[number];

export type LeaveRequest = {
  id: string;
  employeeId: string | null;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: string;
  reason: string | null;
  status: LeaveStatus;
  payrollTreatment: LeavePayrollTreatment | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreateLeaveRequestInput = {
  employeeId: string;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason?: string;
  createdBy: string;
};

export type ApproveLeaveRequestInput = {
  payrollTreatment: LeavePayrollTreatment;
  reviewNote?: string;
  reviewedBy: string;
};

export type RejectLeaveRequestInput = {
  reviewNote?: string;
  reviewedBy: string;
};

export type LeaveRequestFilter = { employeeId?: string; status?: string };

const LEAVE_KEY = ["leave"] as const;

function toQuery(filter?: LeaveRequestFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.employeeId) params.set("employeeId", filter.employeeId);
  if (filter.status) params.set("status", filter.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function useLeaveRequests(filter?: LeaveRequestFilter) {
  return useQuery({
    queryKey: [...LEAVE_KEY, filter],
    queryFn: () => apiClient.get<LeaveRequest[]>(`/leave${toQuery(filter)}`),
  });
}

export function useCreateLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLeaveRequestInput) => apiClient.post<LeaveRequest>("/leave", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LEAVE_KEY }),
  });
}

export function useApproveLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ApproveLeaveRequestInput & { id: string }) =>
      apiClient.post<LeaveRequest>(`/leave/${id}/approve`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LEAVE_KEY }),
  });
}

export function useRejectLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: RejectLeaveRequestInput & { id: string }) =>
      apiClient.post<LeaveRequest>(`/leave/${id}/reject`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LEAVE_KEY }),
  });
}
