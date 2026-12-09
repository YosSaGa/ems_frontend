// Maps to /payroll-components -- hr.payroll_components, the configurable
// earning/deduction catalog (DATABASE_V3.md §31). No delete: a component
// already referenced by payroll_line_items snapshots its code/name, so
// deactivating (isActive) is the correct way to retire one, not deleting it.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const PAYROLL_COMPONENT_TYPES = ["earning", "deduction"] as const;
export type PayrollComponentType = (typeof PAYROLL_COMPONENT_TYPES)[number];

export type PayrollComponent = {
  id: string;
  code: string;
  name: string;
  componentType: PayrollComponentType;
  isStatutory: boolean;
  isActive: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreatePayrollComponentInput = {
  code: string;
  name: string;
  componentType: PayrollComponentType;
  isStatutory?: boolean;
  description?: string;
  createdBy: string;
};

export type UpdatePayrollComponentInput = {
  name?: string;
  isStatutory?: boolean;
  isActive?: boolean;
  description?: string;
};

const PAYROLL_COMPONENTS_KEY = ["payroll-components"] as const;

export function usePayrollComponents() {
  return useQuery({
    queryKey: PAYROLL_COMPONENTS_KEY,
    queryFn: () => apiClient.get<PayrollComponent[]>("/payroll-components"),
  });
}

export function useCreatePayrollComponent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayrollComponentInput) => apiClient.post<PayrollComponent>("/payroll-components", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_COMPONENTS_KEY }),
  });
}

export function useUpdatePayrollComponent(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdatePayrollComponentInput) => apiClient.patch<PayrollComponent>(`/payroll-components/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_COMPONENTS_KEY }),
  });
}
