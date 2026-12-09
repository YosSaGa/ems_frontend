// Maps to /payroll-line-items -- hr.payroll_line_items, the auditable
// earnings/deductions breakdown behind one hr.payroll_records row
// (DATABASE_V3.md §31). Only addable/removable while the parent record is
// still draft/calculated -- enforced by the backend, surfaced here as a 409.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";
import type { PayrollComponentType } from "./payroll-components.ts";

export type PayrollLineItem = {
  id: string;
  payrollRecordId: string;
  componentId: string | null;
  componentCodeSnapshot: string;
  componentNameSnapshot: string;
  componentType: PayrollComponentType;
  amount: string;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

export type CreatePayrollLineItemInput = {
  payrollRecordId: string;
  componentId?: string;
  componentCodeSnapshot: string;
  componentNameSnapshot: string;
  componentType: PayrollComponentType;
  amount: number;
  notes?: string;
  createdBy: string;
};

const PAYROLL_LINE_ITEMS_KEY = ["payroll-line-items"] as const;

export function usePayrollLineItems(payrollRecordId: string | undefined) {
  return useQuery({
    queryKey: [...PAYROLL_LINE_ITEMS_KEY, payrollRecordId],
    queryFn: () => apiClient.get<PayrollLineItem[]>(`/payroll-line-items?payrollRecordId=${payrollRecordId}`),
    enabled: !!payrollRecordId,
  });
}

export function useCreatePayrollLineItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayrollLineItemInput) => apiClient.post<PayrollLineItem>("/payroll-line-items", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_LINE_ITEMS_KEY }),
  });
}

export function useDeletePayrollLineItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/payroll-line-items/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_LINE_ITEMS_KEY }),
  });
}
