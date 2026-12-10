
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

// ============================================================
// ENUMS
// ============================================================

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contractor"
  | "intern";

export type EmploymentStatus =
  | "active"
  | "on_leave"
  | "resigned"
  | "terminated";

export type AccessScope =
  | "field_only"
  | "office_only"
  | "hybrid";

// ============================================================
// USER
// ============================================================

export type User = {
  id: string;

  // [Company/department/role rules, claude_prompt.txt] "Every account
  // belongs to a company."
  companyId: string;
  departmentId: string | null;
  isActive: boolean;
  accessScope: AccessScope | null;

  createdAt: string;
  updatedAt: string;

  isTechnician?: boolean;

  username?: string;
  externalSubject?: string | null;
  lastLoginAt?: string | null;

  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarPath?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;

  avatarUrl?: string | null;
  role?: string | null;
  department?: string | null;
  employmentType?: EmploymentType | null;
  startDate?: string | null;
  employeeCode?: number | null;
};

// ============================================================
// USER DETAILS
// ============================================================

export type UserDetails = {
  id: string;

  companyId: string;
  departmentId: string | null;
  isActive: boolean;
  accessScope: AccessScope | null;

  createdAt: string;
  updatedAt: string;

  username: string | null;
  externalSubject: string | null;
  lastLoginAt: string | null;

  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  avatarPath: string | null;
  address: string | null;
  city: string | null;
  country: string | null;

  isTechnician: boolean;
};

// ============================================================
// EMPLOYEE
// ============================================================

export type Employee = {
  id: string;
  userId: string;
  employeeCode: number | null;
  startDate: string | null;
  employmentType: EmploymentType | null;
  employmentStatus: EmploymentStatus;
  endDate: string | null;
};

// ============================================================
// CREATE USER
// ============================================================

export type CreateUserInput = {
  name: string;
  username: string;
  password: string;

  email?: string;
  phone?: string;
  isActive?: boolean;

  // [Company/department/role rules, claude_prompt.txt] "Create-account
  // accepts companyId, departmentId (nullable) and roleIds." `department`
  // (legacy name/code) is kept for the other existing create dialogs,
  // which this task does not touch.
  companyId?: string;
  departmentId?: string | null;
  department?: string;

  address?: string;
  city?: string;
  country?: string;

  employmentType?: EmploymentType;
  startDate?: string;
  employeeCode?: number;

  accessScope?: AccessScope | null;

  // Legacy single role support
  roleId?: string;

  // New multiple role support
  roleIds?: string[];
};

// ============================================================
// UPDATE USER
// ============================================================

export type UpdateUserInput = {
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  isActive?: boolean;
  password?: string;

  // [Company/department/role rules, claude_prompt.txt] Rule 5: only valid
  // for a system account (no department) -- a department member's
  // company changes through the transfer flow instead; the backend
  // rejects it otherwise.
  companyId?: string;

  department?: string;
  address?: string;
  city?: string;
  country?: string;

  employmentType?: EmploymentType;
  startDate?: string;
  employeeCode?: number | null;

  accessScope?: AccessScope | null;
};

// ============================================================
// USER ROLE ASSIGNMENTS
// ============================================================

export type UserRoleAssignment = {
  user_id: string;
  user_username: string | null;
  first_name: string | null;
  last_name: string | null;
  user_email: string | null;
  roles: string[] | null;
};

// ============================================================
// QUERY KEYS
// ============================================================

export const USERS_KEY = ["users"] as const;

export const USER_DETAILS_KEY = [
  ...USERS_KEY,
  "details",
] as const;

const USER_ROLE_ASSIGNMENTS_KEY = [
  "user-role-assignments",
] as const;

// ============================================================
// GET USERS
// ============================================================

export function useUsers() {
  return useQuery({
    queryKey: USERS_KEY,
    queryFn: () =>
      apiClient.get<User[]>("/user-access/users"),
  });
}

// ============================================================
// GET USER DETAILS
// ============================================================

export function useUserDetails(
  userId: string | undefined,
) {
  return useQuery({
    queryKey: [...USER_DETAILS_KEY, userId],

    queryFn: () =>
      apiClient.get<UserDetails>(
        `/user-access/users/${userId}/details`,
      ),

    enabled: !!userId,
  });
}

// ============================================================
// GET USER ROLE ASSIGNMENTS
// ============================================================

export function useUserRoleAssignments(enabled = true) {
  return useQuery({
    queryKey: USER_ROLE_ASSIGNMENTS_KEY,
    queryFn: () =>
      apiClient.get<UserRoleAssignment[]>(
        "/user-access/users/roles",
      ),
    enabled,
  });
}

// ============================================================
// GET ROLE IDS FOR USER
// ============================================================

export function useUserRoleIds(
  userId: string | undefined,
) {
  return useQuery({
    queryKey: [
      ...USER_ROLE_ASSIGNMENTS_KEY,
      userId,
    ],

    queryFn: () =>
      apiClient.get<string[]>(
        `/user-access/users/${userId}/roles`,
      ),

    enabled: !!userId,
  });
}

// ============================================================
// REPLACE USER ROLES
// ============================================================

export function useReplaceUserRoles(
  userId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (roleIds: string[]) =>
      apiClient.put<void>(
        `/user-access/users/${userId}/roles`,
        { roleIds },
      ),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: USER_ROLE_ASSIGNMENTS_KEY,
      });

      queryClient.invalidateQueries({
        queryKey: ["settings-roles"],
      });

      queryClient.invalidateQueries({
        queryKey: USERS_KEY,
      });
    },
  });
}

// ============================================================
// CREATE USER
// ============================================================

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      apiClient.post<User>(
        "/user-access/users",
        input,
      ),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: USERS_KEY,
      });

      queryClient.invalidateQueries({
        queryKey: USER_ROLE_ASSIGNMENTS_KEY,
      });
    },
  });
}

// ============================================================
// UPDATE USER
// ============================================================

export function useUpdateUser(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      input: Partial<UpdateUserInput>,
    ) =>
      apiClient.patch<User>(
        `/user-access/users/${id}`,
        input,
      ),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: USERS_KEY,
      });

      queryClient.invalidateQueries({
        queryKey: USER_ROLE_ASSIGNMENTS_KEY,
      });

      queryClient.invalidateQueries({
        queryKey: [...USER_DETAILS_KEY, id],
      });
    },
  });
}

// ============================================================
// CONVERT ACCOUNT TYPE
// [Company/department/role rules, claude_prompt.txt] Rule 6.
// ============================================================

function invalidateAfterAccountTypeChange(queryClient: ReturnType<typeof useQueryClient>, id: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: USERS_KEY }),
    queryClient.invalidateQueries({ queryKey: USER_ROLE_ASSIGNMENTS_KEY }),
    queryClient.invalidateQueries({ queryKey: [...USER_DETAILS_KEY, id] }),
  ]);
}

export function useConvertToSystemAccount(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { roleIds: string[]; note?: string | null }) =>
      apiClient.post<void>(`/user-access/users/${id}/convert-to-system-account`, input),
    onSuccess: () => invalidateAfterAccountTypeChange(queryClient, id),
  });
}

export function useConvertToDepartmentMember(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { departmentId: string; roleIds: string[]; note?: string | null }) =>
      apiClient.post<void>(`/user-access/users/${id}/convert-to-department-member`, input),
    onSuccess: () => invalidateAfterAccountTypeChange(queryClient, id),
  });
}

// ============================================================
// DELETE USER
// ============================================================

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{
        id: string;
        deleted: boolean;
      }>(
        `/user-access/users/${id}`,
      ),

    onSuccess: (_, id) => {
      queryClient.invalidateQueries({
        queryKey: USERS_KEY,
      });

      queryClient.invalidateQueries({
        queryKey: USER_ROLE_ASSIGNMENTS_KEY,
      });

      queryClient.removeQueries({
        queryKey: [...USER_DETAILS_KEY, id],
      });
    },
  });
}
