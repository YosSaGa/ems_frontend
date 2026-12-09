// Maps to /payroll-periods -- hr.payroll_periods, the container for one
// payroll run (DATABASE_V3.md §31). The calculate/review/approve/pay actions
// cascade status to every hr.payroll_records row generated for the period.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";
import type { PayrollRecord } from "./payroll.ts";

export const PAYROLL_PERIOD_STATUSES = ["draft", "calculating", "calculated", "reviewed", "approved", "paid"] as const;
export type PayrollPeriodStatus = (typeof PAYROLL_PERIOD_STATUSES)[number];

export type PayrollPeriod = {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  status: PayrollPeriodStatus;
  calculationDate: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreatePayrollPeriodInput = {
  name: string;
  periodStart: string;
  periodEnd: string;
  notes?: string;
  createdBy: string;
};

export type CalculateResult = {
  period: PayrollPeriod;
  processed: number;
  skipped: { employeeId: string; employeeName: string; reason: string }[];
  warnings: string[];
};

const PAYROLL_PERIODS_KEY = ["payroll-periods"] as const;
const PAYROLL_KEY = ["payroll"] as const;

export function usePayrollPeriods() {
  return useQuery({
    queryKey: PAYROLL_PERIODS_KEY,
    queryFn: () => apiClient.get<PayrollPeriod[]>("/payroll-periods"),
  });
}

export function usePayrollPeriod(id: string | undefined) {
  return useQuery({
    queryKey: [...PAYROLL_PERIODS_KEY, id],
    queryFn: () => apiClient.get<PayrollPeriod>(`/payroll-periods/${id}`),
    enabled: !!id,
  });
}

export function useCreatePayrollPeriod() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayrollPeriodInput) => apiClient.post<PayrollPeriod>("/payroll-periods", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_PERIODS_KEY }),
  });
}

function useInvalidateAfterAction() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: PAYROLL_PERIODS_KEY });
    queryClient.invalidateQueries({ queryKey: PAYROLL_KEY });
  };
}

// [Actor-trust fix] calculatedBy/userId removed from all three -- the
// backend resolves the acting user server-side from the authenticated
// caller now (PayrollPeriodController), never from the request body.
export function useCalculatePayrollPeriod() {
  const invalidate = useInvalidateAfterAction();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<CalculateResult>(`/payroll-periods/${id}/calculate`, undefined),
    onSuccess: invalidate,
  });
}

export function useReviewPayrollPeriod() {
  const invalidate = useInvalidateAfterAction();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<PayrollPeriod>(`/payroll-periods/${id}/review`, undefined),
    onSuccess: invalidate,
  });
}

export function useApprovePayrollPeriod() {
  const invalidate = useInvalidateAfterAction();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<PayrollPeriod>(`/payroll-periods/${id}/approve`, undefined),
    onSuccess: invalidate,
  });
}

export function usePayPayrollPeriod() {
  const invalidate = useInvalidateAfterAction();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<PayrollPeriod>(`/payroll-periods/${id}/pay`, undefined),
    onSuccess: invalidate,
  });
}

export type { PayrollRecord };
