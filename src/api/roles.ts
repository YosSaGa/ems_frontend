import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type Role = {
  id: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  departmentId: string | null;
  userCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type CreateRoleInput = {
  name: string;
  description?: string;
  // [HR module creation flows] Mirrors ems-backend's CreateRoleDto:
  // isSystemRole defaults to false (a department role) when omitted;
  // departmentId is required for a department role, must be omitted for
  // a system role. Backend enforces both, including the Owner/Admin-only
  // check for isSystemRole: true.
  isSystemRole?: boolean;
  departmentId?: string;
};

export type UpdateRoleInput = {
  name?: string;
  description?: string;
};

const ROLES_KEY = ["settings-roles"] as const;
const ROLE_PERMISSIONS_KEY = (roleId: string) => ["settings-roles", roleId, "permissions"] as const;

export function useRoles() {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: () => apiClient.get<Role[]>("/settings/roles"),
  });
}

export function useRole(id: string | undefined) {
  return useQuery({
    queryKey: [...ROLES_KEY, id],
    queryFn: () => apiClient.get<Role>(`/settings/roles/${id}`),
    enabled: !!id,
  });
}

export function useRolePermissionIds(id: string | undefined) {
  return useQuery({
    queryKey: ROLE_PERMISSIONS_KEY(id ?? ""),
    queryFn: () => apiClient.get<string[]>(`/settings/roles/${id}/permissions`),
    enabled: !!id,
  });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRoleInput) => apiClient.post<Role>("/settings/roles", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}

export function useUpdateRole(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateRoleInput) => apiClient.patch<Role>(`/settings/roles/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/settings/roles/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
  });
}

// Full-replace set -- see ems-backend RoleService.replacePermissions for the
// diff-and-apply transaction this triggers server-side.
export function useReplaceRolePermissions(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (permissionIds: string[]) => apiClient.put<void>(`/settings/roles/${id}/permissions`, { permissionIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ROLE_PERMISSIONS_KEY(id) });
      queryClient.invalidateQueries({ queryKey: ROLES_KEY });
    },
  });
}
