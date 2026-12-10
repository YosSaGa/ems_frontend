// Maps to /team-members -- hr.team_members. Full CRUD as of
// CreateTeamMemberDto/UpdateTeamMemberDto in ems-backend (Phase 1: Employee
// Management/Onboarding) -- no DELETE, deactivate (status: 'inactive')
// instead, since employee history (payroll, work sessions, etc.) must stay
// intact. team_members.userId links an employee record back to the
// core.users login identity the dev-only CurrentUserProvider tracks; that's
// how "My Work" resolves which employee the selected user actually is.
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { USERS_KEY, useUserRoleAssignments } from "./users.ts";

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contractor", "intern"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const ACTIVE_STATUSES = ["active", "inactive"] as const;
export type ActiveStatus = (typeof ACTIVE_STATUSES)[number];

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  department: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  employmentType: EmploymentType;
  status: ActiveStatus;
  startDate: string | null;
  notes: string | null;
  avatar: string | null;
  userId: string | null;
  employeeCode: number | null;
  // [is_technician + self-service draft editing, v76] The real, current
  // source of truth for "is this person a technician" -- used to gate the
  // Check-In action (My Work) and technician-only assignment pickers, not
  // the RBAC Technician role tag.
  isTechnician: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

// [User Authentication & Employee Onboarding] userId links to an EXISTING
// core.users row; newUserAccount creates a brand-new one and links it in
// the same request. Mutually exclusive -- enforced by the backend DTO, not
// just the form.
export type NewUserAccountInput = { email: string; password: string };

export type CreateTeamMemberInput = {
  name: string;
  role: string;
  department: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  employmentType: EmploymentType;
  status?: ActiveStatus;
  startDate?: string;
  notes?: string;
  avatar?: string;
  userId?: string;
  newUserAccount?: NewUserAccountInput;
  // Only valid together with newUserAccount -- assigns this role to the
  // brand-new login in the same request (ems-backend v34).
  roleId?: string;
  employeeCode?: number;
  createdBy: string;
};

export type UpdateTeamMemberInput = Omit<CreateTeamMemberInput, "createdBy" | "userId" | "roleId" | "employeeCode"> & {
  // null explicitly unlinks (clears an existing employee's login account)
  // -- undefined just means "not part of this update".
  userId?: string | null;
  // null explicitly clears the code -- undefined means "not part of this update".
  employeeCode?: number | null;
};

const TEAM_MEMBERS_KEY = ["team-members"] as const;

export function useTeamMembers() {
  return useQuery({
    queryKey: TEAM_MEMBERS_KEY,
    queryFn: () => apiClient.get<TeamMember[]>("/team-members"),
  });
}

// Recover missing display names only when the user can read account profiles.
// Match stable user IDs; never infer a name from username or department.
export function useAttendanceTeamMembers() {
  const members = useTeamMembers();
  const { hasPermission } = useCurrentUser();
  const needsNames = !!members.data?.some((member) => !member.name?.trim());
  const canReadNames = hasPermission("user_access.read");
  const names = useUserRoleAssignments(canReadNames && needsNames);
  const data = useMemo(() => {
    if (!members.data || !canReadNames || !needsNames || names.isError || !names.data) return members.data;
    const byId = new Map(
      names.data.map((account) => [
        account.user_id,
        [account.first_name, account.last_name].filter(Boolean).join(" ").trim(),
      ]),
    );
    return members.data.map((member) => {
      const name = member.name?.trim() || byId.get(member.userId ?? member.id);
      return name ? { ...member, name } : member;
    });
  }, [members.data, canReadNames, needsNames, names.data, names.isError]);
  return { ...members, data };
}

export function useTeamMember(id: string | undefined) {
  return useQuery({
    queryKey: [...TEAM_MEMBERS_KEY, id],
    queryFn: () => apiClient.get<TeamMember>(`/team-members/${id}`),
    enabled: !!id,
  });
}

// [One people page] Also invalidates the users list and role-assignments
// queries -- a create here can bring a brand-new login into existence
// (newUserAccount + roleId), which the merged people page's useUsers()/
// useUserRoleAssignments() caches would otherwise miss until an unrelated
// refetch happened to come along.
export function useCreateTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTeamMemberInput) => apiClient.post<TeamMember>("/team-members", input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_KEY });
      queryClient.invalidateQueries({ queryKey: USERS_KEY });
      queryClient.invalidateQueries({ queryKey: ["user-role-assignments"] });
    },
  });
}

// [One people page] Same reasoning as useCreateTeamMember above -- an
// update here can create a login (newUserAccount) or remove one
// (userId: null), either of which changes what the users list/role
// assignments queries should show.
export function useUpdateTeamMember(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<UpdateTeamMemberInput>) => apiClient.patch<TeamMember>(`/team-members/${id}`, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_KEY });
      queryClient.invalidateQueries({ queryKey: USERS_KEY });
      queryClient.invalidateQueries({ queryKey: ["user-role-assignments"] });
    },
  });
}

// Hard-deletes an employee with no history (ems-backend v34:
// team_members.delete permission, 409 if history exists, 400 on
// self-delete, 404 if missing/not an employee). Also invalidates the users
// list -- a login account's own row never changes, but a caller watching
// both lists at once (e.g. the detail page's linked-login lookup) should
// still see a consistent picture after the employee row disappears.
export function useDeleteTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<{ id: string; deleted: boolean }>(`/team-members/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEAM_MEMBERS_KEY });
      queryClient.invalidateQueries({ queryKey: USERS_KEY });
    },
  });
}

// The hr.team_members row for the currently-selected dev user, if any. Most
// screens in this app act on behalf of core.users (createdBy); the
// Employee Work Management screens act on behalf of an hr.team_members row
// instead, so this is the bridge between the two identities.
export function useMyTeamMember() {
  const { currentUserId } = useCurrentUser();
  const query = useTeamMembers();
  const me = query.data?.find((m) => m.userId === currentUserId) ?? null;
  return { ...query, me };
}
