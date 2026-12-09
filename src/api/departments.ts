
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type Department = {
  id: string;
  // [Companies -> core migration, claude_prompt.txt] "core.departments.
  // company_id is NOT NULL" -- every department has one.
  companyId: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  userCount: number;
  employeeCount: number;
};

export type CreateDepartmentInput = {
  companyId: string;
  code: string;
  name: string;
  description?: string | null;
  isActive?: boolean;
};

export type UpdateDepartmentInput = {
  companyId?: string;
  code?: string;
  name?: string;
  description?: string | null;
  isActive?: boolean;
};

export type UpdateDepartmentStatusInput = {
  isActive: boolean;
};

export type TransferUserDepartmentInput = {
  userId: string;
  newDepartmentId: string;
  newRoleIds: string[];
  note?: string | null;
};

export type TransferUserDepartmentResponse = {
  message: string;
};

const DEPARTMENTS_KEY = ["settings-departments"] as const;

// [Companies -> core migration, claude_prompt.txt] "GET /departments
// accepts an optional companyId filter" -- used by CreateAccountWizard's
// new company step to scope the department list to the chosen company.
export function useDepartments(activeOnly = false, companyId?: string) {
  const params = new URLSearchParams();
  if (activeOnly) params.set("activeOnly", "true");
  if (companyId) params.set("companyId", companyId);
  const query = params.toString();

  return useQuery({
    queryKey: [...DEPARTMENTS_KEY, { activeOnly, companyId }],
    queryFn: () => apiClient.get<Department[]>(`/departments${query ? `?${query}` : ""}`),
  });
}

export function useDepartment(id: string | undefined) {
  return useQuery({
    queryKey: [...DEPARTMENTS_KEY, id],
    queryFn: () => apiClient.get<Department>(`/departments/${id}`),
    enabled: !!id,
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateDepartmentInput) =>
      apiClient.post<Department>("/departments", input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: DEPARTMENTS_KEY }),
  });
}

export function useUpdateDepartment(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateDepartmentInput) =>
      apiClient.patch<Department>(`/departments/${id}`, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: DEPARTMENTS_KEY }),
  });
}

export function useUpdateDepartmentStatus(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateDepartmentStatusInput) =>
      apiClient.patch<Department>(`/departments/${id}/status`, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: DEPARTMENTS_KEY }),
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ message: string }>(`/departments/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: DEPARTMENTS_KEY }),
  });
}

// ============================================================
// TRANSFER USER DEPARTMENT
// POST /departments/transfer
// ============================================================

export function useTransferUserDepartment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TransferUserDepartmentInput) =>
      apiClient.post<TransferUserDepartmentResponse>(
        "/departments/transfer",
        input,
      ),

    onSuccess: async () => {
      // `["users"]` already covers `["users","details",userId]` by
      // React Query's own prefix matching -- invalidating that narrower
      // key too was a redundant duplicate (claude_prompt.txt, "avoid
      // unnecessary duplicate query invalidations"). USER_DETAILS_KEY
      // (["users","details"]) is still refreshed by this one broader
      // call, which is exactly what was being asked for.
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: DEPARTMENTS_KEY,
        }),

        queryClient.invalidateQueries({
          queryKey: ["users"],
        }),

        queryClient.invalidateQueries({
          queryKey: ["user-role-assignments"],
        }),

        queryClient.invalidateQueries({
          queryKey: ["settings-roles"],
        }),
      ]);
    },
  });
}
