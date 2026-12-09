import type { EmploymentType, TeamMember } from "@/api/team-members.ts";
import type { User, UserRoleAssignment } from "@/api/users.ts";

export type Person = {
  id: string;
  name: string;
  email: string | null;
  employeeCode: number | null;
  jobTitle: string | null;
  department: string | null;
  // [Design the add/edit person form] `avatar`/`avatarUrl` -- writable
  // today only through /team-members ("avatar"); /user-access/users has no
  // create/update field for it at all (verified against both DTOs), only
  // the read-only column. Carried here for display either way; the form
  // only lets an employee edit it, for exactly that reason.
  avatar: string | null;
  // [One person, one set of fields, claude_prompt.txt] decision 1's
  // remaining HR fields -- now carried for every person, not just
  // employees, since /user-access/users returns them too (v43).
  address: string | null;
  city: string | null;
  country: string | null;
  employmentType: EmploymentType | null;
  startDate: string | null;
  notes: string | null;
  roles: string[];
  canLogin: boolean;
  isEmployee: boolean;
  isTechnician?: boolean;
  // Employee status (hr.team_members.status, active/inactive) when this
  // person is an employee; otherwise the login's own is_active, since a
  // login-only person has no other notion of "status" to show in this
  // column. Two genuinely separate core.users columns (status vs
  // is_active) -- see PersonDetailPage.tsx for why both surface there as
  // two independent controls instead of being collapsed into one.
  status: "active" | "inactive";
  // [Complete the merged people page] Restored -- the old standalone Users
  // list showed this; null for someone who can't log in at all, not just
  // for someone who's never logged in (the API's own User.lastLoginAt is
  // the same distinction).
  lastLoginAt: string | null;
  employee: TeamMember | null;
  user: User | null;
};

// The union of /team-members (is_employee = true) and /user-access/users
// (can_login = true), de-duplicated by id -- the same core.users row shows
// up in both responses when a person is both. Both lists already carry
// everything the merged list/detail pages need; no second request per row.
export function mergePeople(
  employees: TeamMember[] | undefined,
  users: User[] | undefined,
  roleAssignments: UserRoleAssignment[] | undefined,
): Person[] {
  const rolesByUserId = new Map<string, string[]>();
  for (const a of roleAssignments ?? []) {
    rolesByUserId.set(
      a.user_id,
      (a.roles ?? []).filter((r): r is string => typeof r === "string"),
    );
  }

  const byId = new Map<string, Person>();

  for (const e of employees ?? []) {
    byId.set(e.id, {
      id: e.id,
      name: e.name,
      email: e.email,
      employeeCode: e.employeeCode,
      jobTitle: e.role,
      department: e.department,
      avatar: e.avatar,
      address: e.address,
      city: e.city,
      country: e.country,
      employmentType: e.employmentType,
      startDate: e.startDate,
      notes: e.notes,
      roles: [],
      canLogin: false,
      isEmployee: true,
      // [Design the add/edit person form] Was never actually read here --
      // `isTechnician` was declared on this type but no branch of this
      // function ever assigned it, so every merged Person silently showed
      // `undefined` regardless of the real hr.team_members-era value.
      // Real bug, fixed here (TeamMember already carries it correctly).
      isTechnician: e.isTechnician,
      status: e.status,
      lastLoginAt: null,
      employee: e,
      user: null,
    });
  }

  for (const u of users ?? []) {
    const existing = byId.get(u.id);

    if (existing) {
      existing.canLogin = true;
      existing.roles = rolesByUserId.get(u.id) ?? [];
      existing.user = u;
      existing.lastLoginAt = u.lastLoginAt ?? null;

      existing.email = existing.email ?? u.email ?? null;
    } else {
      byId.set(u.id, {
        id: u.id,
        name: u.name ?? u.email ?? u.id,
        email: u.email ?? null,
        employeeCode: u.employeeCode ?? null,
        jobTitle: u.role ?? null,
        department: u.department ?? null,
        avatar: u.avatarUrl ?? null,
        address: u.address ?? null,
        city: u.city ?? null,
        country: u.country ?? null,
        employmentType: u.employmentType ?? null,
        startDate: u.startDate ?? null,
        notes: null,
        roles: rolesByUserId.get(u.id) ?? [],
        canLogin: true,
        isEmployee: false,
        status: u.isActive ? "active" : "inactive",
        lastLoginAt: u.lastLoginAt ?? null,
        employee: null,
        user: u,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}
