// Maps to /payroll -- hr.payroll_records. gross_pay/total_deductions/net_pay
// are DB GENERATED columns (never sent on write). Once 'approved' or 'paid',
// hr.guard_payroll_finalization() rejects any further edit except the
// approved -> paid transition -- see review/approve/pay below.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const PAYROLL_STATUSES = ["draft", "calculated", "reviewed", "approved", "paid"] as const;
export type PayrollStatus = (typeof PAYROLL_STATUSES)[number];

export type PayrollRecord = {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string | null;
  role: string | null;
  payPeriodStart: string;
  payPeriodEnd: string;
  payDate: string;
  payType: string;
  basicPay: string;
  overtime: string | null;
  bonus: string | null;
  commission: string | null;
  allowances: string | null;
  grossPay: string | null;
  taxDeduction: string | null;
  socialSecurity: string | null;
  healthInsurance: string | null;
  otherDeductions: string | null;
  totalDeductions: string | null;
  netPay: string | null;
  status: PayrollStatus;
  notes: string | null;
  payrollPeriodId: string | null;
  adjustsRecordId: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreateAdjustmentInput = {
  employeeId: string;
  employeeName: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  payDate: string;
  payType: string;
  basicPay: number;
  overtime?: number;
  bonus?: number;
  commission?: number;
  allowances?: number;
  taxDeduction?: number;
  socialSecurity?: number;
  healthInsurance?: number;
  otherDeductions?: number;
  notes?: string;
  payrollPeriodId?: string;
  adjustsRecordId: string;
  createdBy: string;
};

export type PayrollRecordFilter = { payrollPeriodId?: string; employeeId?: string; status?: string };

const PAYROLL_KEY = ["payroll"] as const;

function toQuery(filter?: PayrollRecordFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.payrollPeriodId) params.set("payrollPeriodId", filter.payrollPeriodId);
  if (filter.employeeId) params.set("employeeId", filter.employeeId);
  if (filter.status) params.set("status", filter.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function usePayrollRecords(filter?: PayrollRecordFilter) {
  return useQuery({
    queryKey: [...PAYROLL_KEY, filter],
    queryFn: () => apiClient.get<PayrollRecord[]>(`/payroll${toQuery(filter)}`),
  });
}

export function usePayrollRecord(id: string | undefined) {
  return useQuery({
    queryKey: [...PAYROLL_KEY, id],
    queryFn: () => apiClient.get<PayrollRecord>(`/payroll/${id}`),
    enabled: !!id,
  });
}

export function useCreateAdjustment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAdjustmentInput) => apiClient.post<PayrollRecord>("/payroll", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_KEY }),
  });
}
