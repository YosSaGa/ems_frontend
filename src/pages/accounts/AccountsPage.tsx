import { useNavigate, useSearchParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Users,
  Plus,
  Search,
  MoreHorizontal,
  ShieldCheck,
  Building2,
  Repeat,
  Power,
  PowerOff,
  UserCheck,
  Cpu,
  X,
  Wallet,
  Clock4,
} from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Input } from "@/components/ui/input.tsx";
import { FilterToolbar, type FilterChip } from "@/components/ui/filter-toolbar.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import {
  MultiSelect,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectInput,
  MultiSelectItem,
  MultiSelectList,
  MultiSelectTrigger,
  MultiSelectValue,
} from "@/components/ui/multi-select.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { UserAvatar } from "@/components/shared/UserAvatar.tsx";

import { CreateAccountWizard } from "@/pages/hr-accounts/accounts/_components/CreateAccountWizard.tsx";
import { HrAccountRolesDialog } from "@/pages/hr-accounts/_components/HrAccountRolesDialog.tsx";
import { HrAccountDepartmentDialog } from "@/pages/hr-accounts/_components/HrAccountDepartmentDialog.tsx";
import { HrAccountCompanyDialog } from "@/pages/hr-accounts/_components/HrAccountCompanyDialog.tsx";
import { HrConvertAccountTypeDialog } from "@/pages/hr-accounts/_components/HrConvertAccountTypeDialog.tsx";

import {
  useUsers,
  useUserRoleAssignments,
  useUpdateUser,
  type User,
} from "@/api/users.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

const ALL = "__all__";
const NO_ROLE = "__none__";

export default function AccountsPage() {
  const { hasPermission } = useCurrentUser();
  const canCreate = hasPermission("user_access.create");
  const canUpdate = hasPermission("user_access.update");

  const {
    data: users,
    isLoading: usersLoading,
    isError: usersError,
    refetch: refetchUsers,
  } = useUsers();
  const { data: roleAssignments, isLoading: rolesLoading } =
    useUserRoleAssignments();
  const { data: teamMembers } = useTeamMembers();
  const { data: departments } = useDepartments();
  const { data: companies } = useCompanies();

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const statusFilter = searchParams.get("status") ?? ALL;
  const typeFilter = searchParams.get("type") ?? ALL;
  const roleFilters = searchParams.getAll("role");

  function updateFilters(
    changes: Partial<{
      search: string;
      statusFilter: string;
      typeFilter: string;
      roleFilters: string[];
    }>,
  ) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (changes.search !== undefined) {
          if (changes.search) next.set("q", changes.search);
          else next.delete("q");
        }
        if (changes.statusFilter !== undefined) {
          if (changes.statusFilter !== ALL)
            next.set("status", changes.statusFilter);
          else next.delete("status");
        }
        if (changes.typeFilter !== undefined) {
          if (changes.typeFilter !== ALL) next.set("type", changes.typeFilter);
          else next.delete("type");
        }
        if (changes.roleFilters !== undefined) {
          next.delete("role");
          for (const r of changes.roleFilters) next.append("role", r);
        }
        return next;
      },
      { replace: true },
    );
  }

  const [wizardOpen, setWizardOpen] = useState(false);
  const [rolesTarget, setRolesTarget] = useState<User | null>(null);
  const [transferTarget, setTransferTarget] = useState<User | null>(null);
  const [companyTarget, setCompanyTarget] = useState<User | null>(null);
  const [convertTarget, setConvertTarget] = useState<User | null>(null);
  const [statusTarget, setStatusTarget] = useState<User | null>(null);

  const updateStatus = useUpdateUser(statusTarget?.id ?? "");

  const isLoading = usersLoading || rolesLoading;

  const rows = useMemo(() => {
    return (users ?? []).map((user) => {
      const assignment = roleAssignments?.find((a) => a.user_id === user.id);
      const teamMember = teamMembers?.find((m) => m.userId === user.id) ?? null;
      const department = departments?.find((d) => d.id === user.departmentId);
      const company = companies?.find((c) => c.id === user.companyId);
      const firstName = assignment?.first_name || user.firstName || "";
      const lastName = assignment?.last_name || user.lastName || "";
      const fullName = `${firstName} ${lastName}`.trim();
      const username = (assignment?.user_username || user.username || "").trim();
      const name = fullName || user.name?.trim() || username || "Unnamed";
      const hasSecondLine =
        !!username && username.toLowerCase() !== name.toLowerCase();
      const handle = username.includes("@") ? username : `@${username}`;

      return {
        user,
        teamMember,
        name,
        handle: hasSecondLine ? handle : "",
        username,
        companyName: company?.name ?? "—",
        departmentName: department?.name ?? null,
        roles: assignment?.roles ?? [],
      };
    });
  }, [users, roleAssignments, teamMembers, departments, companies]);

  const { roleOptions, hasUnassignedRole } = useMemo(() => {
    const names = new Set<string>();
    let unassigned = false;
    for (const row of rows) {
      if (row.roles.length === 0) unassigned = true;
      for (const r of row.roles) names.add(r);
    }
    return {
      roleOptions: [...names].sort((a, b) => a.localeCompare(b)),
      hasUnassignedRole: unassigned,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== ALL && String(row.user.isActive) !== statusFilter)
        return false;
      if (typeFilter === "department" && row.user.departmentId === null)
        return false;
      if (typeFilter === "system" && row.user.departmentId !== null)
        return false;
      if (roleFilters.length > 0) {
        const matchesNoRole =
          roleFilters.includes(NO_ROLE) && row.roles.length === 0;
        const matchesAnyRole = row.roles.some((r) => roleFilters.includes(r));
        if (!matchesNoRole && !matchesAnyRole) return false;
      }
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.username.toLowerCase().includes(q) ||
        row.companyName.toLowerCase().includes(q) ||
        row.roles.some((r) => r.toLowerCase().includes(q))
      );
    });
  }, [rows, search, statusFilter, typeFilter, roleFilters]);

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.user.isActive).length;
    const departmentCount = rows.filter(
      (r) => r.user.departmentId !== null,
    ).length;
    const systemCount = total - departmentCount;
    return { total, active, departmentCount, systemCount };
  }, [rows]);

  const noRoleLabel = "No role assigned";

  const activeChips: FilterChip[] = [
    ...(statusFilter !== ALL
      ? [
          {
            id: "status",
            label: "Status",
            optionValue: statusFilter,
            value: statusFilter === "true" ? "Active" : "Inactive",
          },
        ]
      : []),
    ...(typeFilter !== ALL
      ? [
          {
            id: "type",
            label: "Type",
            optionValue: typeFilter,
            value:
              typeFilter === "department"
                ? "Department Member"
                : "System Account",
          },
        ]
      : []),
  ];

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    const next = !statusTarget.isActive;
    try {
      await updateStatus.mutateAsync({ isActive: next });
      toast.success(next ? "Account activated" : "Account deactivated");
      setStatusTarget(null);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update status",
      );
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Accounts"
        description="Manage user accounts, companies, departments, and roles."
        actions={
          canCreate ? (
            <Button onClick={() => setWizardOpen(true)} className="gap-1.5">
              <Plus className="size-3.5" /> New Account
            </Button>
          ) : undefined
        }
      />

      <StatStrip>
        <StatCard
          label="Total Accounts"
          value={isLoading || usersError ? "—" : stats.total}
          icon={Users}
          tone="turquoise"
        />
        <StatCard
          label="Active"
          value={isLoading || usersError ? "—" : stats.active}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          label="Department Members"
          value={isLoading || usersError ? "—" : stats.departmentCount}
          icon={Building2}
        />
        <StatCard
          label="System Accounts"
          value={isLoading || usersError ? "—" : stats.systemCount}
          icon={Cpu}
        />
      </StatStrip>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:flex-1">
          <div className="relative w-full min-w-0 sm:w-72 sm:flex-none">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              className="h-11 pl-8 pr-9 bg-card"
              aria-label="Search accounts"
              placeholder="Search accounts..."
              value={search}
              onChange={(e) => updateFilters({ search: e.target.value })}
            />
            {search && (
              <button
                type="button"
                onClick={() => updateFilters({ search: "" })}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="min-w-0 max-w-full">
            <FilterToolbar
              compact
              filters={activeChips}
              locale="en"
              label="Account filters"
              onRemove={(id) =>
                updateFilters(
                  id === "status"
                    ? { statusFilter: ALL }
                    : { typeFilter: ALL },
                )
              }
              onClearAll={() =>
                updateFilters({
                  statusFilter: ALL,
                  typeFilter: ALL,
                  roleFilters: [],
                })
              }
              addFilter={{
                label: "Add filter",
                align: "start",
                fields: [
                  {
                    id: "status",
                    label: "Status",
                    options: [
                      { value: "true", label: "Active" },
                      { value: "false", label: "Inactive" },
                    ],
                  },
                  {
                    id: "type",
                    label: "Account type",
                    options: [
                      { value: "department", label: "Department Member" },
                      { value: "system", label: "System Account" },
                    ],
                  },
                ],
                onAdd: (chip) => {
                  if (chip.id === "status" && chip.optionValue)
                    updateFilters({ statusFilter: chip.optionValue });
                  if (chip.id === "type" && chip.optionValue)
                    updateFilters({ typeFilter: chip.optionValue });
                },
              }}
            >
              <MultiSelect
                value={roleFilters}
                onValueChange={(next) => updateFilters({ roleFilters: next })}
                className="w-full sm:w-64"
              >
                <MultiSelectTrigger className="min-h-9 py-1">
                  <MultiSelectValue placeholder="Filter roles" />
                  <MultiSelectInput aria-label="Search roles" />
                </MultiSelectTrigger>
                <MultiSelectContent>
                  <MultiSelectList ariaLabel="Roles">
                    {roleOptions.map((roleName) => (
                      <MultiSelectItem
                        key={roleName}
                        value={roleName}
                        textValue={roleName}
                      >
                        {roleName}
                      </MultiSelectItem>
                    ))}
                    {hasUnassignedRole && (
                      <MultiSelectItem value={NO_ROLE} textValue={noRoleLabel}>
                        {noRoleLabel}
                      </MultiSelectItem>
                    )}
                    <MultiSelectEmpty>No matching roles</MultiSelectEmpty>
                  </MultiSelectList>
                </MultiSelectContent>
              </MultiSelect>
            </FilterToolbar>
          </div>
        </div>

        {!isLoading && !usersError && (
          <p
            className="text-xs text-muted-foreground font-mono tabular-nums"
            aria-live="polite"
          >
            Showing {filtered.length} of {rows.length} accounts
          </p>
        )}
        {!isLoading && !usersError && filtered.length > 0 && (
          <p className="text-xs text-muted-foreground lg:hidden">
            Scroll the table horizontally to see more account details.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)] overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : usersError ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-[13px] font-medium">Could not load accounts</p>
            <p className="text-xs text-muted-foreground">
              Check your connection and make sure the backend is running.
            </p>
            <Button size="sm" variant="outline" onClick={() => refetchUsers()}>
              Try again
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>No accounts match</EmptyTitle>
              <EmptyDescription>
                Try adjusting your search or filter criteria.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {filtered.map((row) => {
                const { user } = row;
                const isSystem = user.departmentId === null;
                const actionMenu = (canUpdate || !!row.teamMember) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${row.name}`}
                      >
                        <MoreHorizontal className="size-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canUpdate && (
                        <>
                          <DropdownMenuItem onClick={() => setRolesTarget(user)}>
                            <ShieldCheck className="size-3.5" /> Roles
                          </DropdownMenuItem>
                          {isSystem ? (
                            <DropdownMenuItem
                              onClick={() => setCompanyTarget(user)}
                            >
                              <Building2 className="size-3.5" /> Change Company
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() => setTransferTarget(user)}
                            >
                              <Building2 className="size-3.5" /> Transfer
                              Department
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => setConvertTarget(user)}
                          >
                            <Repeat className="size-3.5" />{" "}
                            {isSystem
                              ? "Convert to Department Member"
                              : "Convert to System Account"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setStatusTarget(user)}
                            variant={user.isActive ? "destructive" : "default"}
                          >
                            {user.isActive ? (
                              <PowerOff className="size-3.5" />
                            ) : (
                              <Power className="size-3.5" />
                            )}{" "}
                            {user.isActive ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                        </>
                      )}
                      {canUpdate && row.teamMember && <DropdownMenuSeparator />}
                      {row.teamMember && (
                        <>
                          <DropdownMenuItem
                            onClick={() =>
                              navigate(
                                `/hr/compensation?employeeId=${encodeURIComponent(row.teamMember!.id)}`,
                              )
                            }
                          >
                            <Wallet className="size-3.5" /> View Compensation
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              navigate(
                                `/hr/attendance?employeeId=${encodeURIComponent(row.teamMember!.id)}`,
                              )
                            }
                          >
                            <Clock4 className="size-3.5" /> View Attendance
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );

                return (
                  <li key={user.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar name={row.name} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {row.name}
                          </div>
                          {row.handle && (
                            <div
                              className="text-xs text-muted-foreground truncate"
                              title="Username"
                            >
                              {row.handle}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          variant={user.isActive ? "success" : "secondary"}
                        >
                          {user.isActive ? "Active" : "Inactive"}
                        </Badge>
                        {actionMenu}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <div>
                        <span className="font-medium text-foreground/80">
                          Company:
                        </span>{" "}
                        {row.companyName}
                      </div>
                      <div>
                        <span className="font-medium text-foreground/80">
                          Type:
                        </span>{" "}
                        {isSystem ? "System" : "Department"}
                      </div>
                      <div className="col-span-2">
                        <span className="font-medium text-foreground/80">
                          Dept / Roles:
                        </span>{" "}
                        {!isSystem && (
                          <span className="mr-1">
                            {row.departmentName ?? "—"}:
                          </span>
                        )}
                        {row.roles.length > 0 ? row.roles.join(", ") : "—"}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="lg:w-[25%]">Account</TableHead>
                    <TableHead className="lg:w-28">Status</TableHead>
                    <TableHead className="w-10 lg:hidden">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                    <TableHead className="lg:w-[20%]">Company</TableHead>
                    <TableHead className="lg:w-32">Type</TableHead>
                    <TableHead>Department / Roles</TableHead>
                    <TableHead className="hidden w-12 lg:table-cell">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => {
                    const { user } = row;
                    const isSystem = user.departmentId === null;
                    const actionMenu = (canUpdate || !!row.teamMember) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Actions for ${row.name}`}
                          >
                            <MoreHorizontal className="size-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {canUpdate && (
                            <>
                              <DropdownMenuItem
                                onClick={() => setRolesTarget(user)}
                              >
                                <ShieldCheck className="size-3.5" /> Roles
                              </DropdownMenuItem>
                              {isSystem ? (
                                <DropdownMenuItem
                                  onClick={() => setCompanyTarget(user)}
                                >
                                  <Building2 className="size-3.5" /> Change
                                  Company
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => setTransferTarget(user)}
                                >
                                  <Building2 className="size-3.5" /> Transfer
                                  Department
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => setConvertTarget(user)}
                              >
                                <Repeat className="size-3.5" />{" "}
                                {isSystem
                                  ? "Convert to Department Member"
                                  : "Convert to System Account"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setStatusTarget(user)}
                                variant={
                                  user.isActive ? "destructive" : "default"
                                }
                              >
                                {user.isActive ? (
                                  <PowerOff className="size-3.5" />
                                ) : (
                                  <Power className="size-3.5" />
                                )}{" "}
                                {user.isActive ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                            </>
                          )}
                          {canUpdate && row.teamMember && (
                            <DropdownMenuSeparator />
                          )}
                          {row.teamMember && (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  navigate(
                                    `/hr/compensation?employeeId=${encodeURIComponent(row.teamMember!.id)}`,
                                  )
                                }
                              >
                                <Wallet className="size-3.5" /> View
                                Compensation
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  navigate(
                                    `/hr/attendance?employeeId=${encodeURIComponent(row.teamMember!.id)}`,
                                  )
                                }
                              >
                                <Clock4 className="size-3.5" /> View Attendance
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    );
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar name={row.name} />
                            <div className="min-w-0">
                              <div className="font-semibold">{row.name}</div>
                              {row.handle && (
                                <div
                                  className="text-xs font-normal text-muted-foreground"
                                  title="Username"
                                >
                                  {row.handle}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={user.isActive ? "success" : "secondary"}
                          >
                            {user.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="lg:hidden">{actionMenu}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.companyName}
                        </TableCell>
                        <TableCell>
                          <span className="text-muted-foreground">
                            {isSystem ? "System" : "Department"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            {!isSystem && (
                              <span className="text-muted-foreground mr-1">
                                {row.departmentName ?? "—"}:
                              </span>
                            )}
                            {row.roles.length > 0 ? (
                              <span>{row.roles.join(", ")}</span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-right lg:table-cell">
                          {actionMenu}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {canCreate && (
        <CreateAccountWizard open={wizardOpen} onOpenChange={setWizardOpen} />
      )}

      {canUpdate && (
        <>
          <HrAccountRolesDialog
            open={rolesTarget !== null}
            onOpenChange={(o) => !o && setRolesTarget(null)}
            user={rolesTarget}
          />
          <HrAccountDepartmentDialog
            open={transferTarget !== null}
            onOpenChange={(o) => !o && setTransferTarget(null)}
            user={transferTarget}
          />
          <HrAccountCompanyDialog
            open={companyTarget !== null}
            onOpenChange={(o) => !o && setCompanyTarget(null)}
            user={companyTarget}
          />
          <HrConvertAccountTypeDialog
            open={convertTarget !== null}
            onOpenChange={(o) => !o && setConvertTarget(null)}
            user={convertTarget}
          />
          <ConfirmDialog
            open={statusTarget !== null}
            onOpenChange={(o) => !o && setStatusTarget(null)}
            title={
              statusTarget?.isActive
                ? "Deactivate this account?"
                : "Activate this account?"
            }
            description={
              statusTarget?.isActive
                ? "Prevents the account from logging in."
                : "Allows the account to log in again."
            }
            confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
            destructive={statusTarget?.isActive}
            loading={updateStatus.isPending}
            onConfirm={handleToggleStatus}
          />
        </>
      )}
    </div>
  );
}
