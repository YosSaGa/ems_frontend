
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Users, Plus, Search, MoreHorizontal, Pencil, ShieldCheck, Building2, Repeat, Power, PowerOff } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty.tsx";
import {
  ErrorState,
  ErrorStateHeader,
  ErrorStateMedia,
  ErrorStateTitle,
  ErrorStateDescription,
} from "@/components/ui/error-state.tsx";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";

import { HrAccountFormDialog } from "./_components/HrAccountFormDialog.tsx";
import { HrAccountRolesDialog } from "./_components/HrAccountRolesDialog.tsx";
import { HrAccountDepartmentDialog } from "./_components/HrAccountDepartmentDialog.tsx";
import { HrAccountCompanyDialog } from "./_components/HrAccountCompanyDialog.tsx";
import { HrConvertAccountTypeDialog } from "./_components/HrConvertAccountTypeDialog.tsx";
import { CreateAccountWizard } from "./accounts/_components/CreateAccountWizard.tsx";

import {
  useUsers,
  useUserRoleAssignments,
  useUpdateUser,
  type User,
} from "@/api/users.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

const ALL = "__all__";

export default function HrAccountsPage() {
  const { hasPermission } = useCurrentUser();

  const canView = hasPermission("user_access.read");
  const canCreate = hasPermission("user_access.create");
  const canUpdate = hasPermission("user_access.update");

  const {
    data: users,
    isLoading: usersLoading,
    isError: usersError,
    error: usersErrorObj,
    refetch: refetchUsers,
  } = useUsers();

  const {
    data: roleAssignments,
    isLoading: rolesLoading,
    isError: rolesError,
    error: rolesErrorObj,
    refetch: refetchRoles,
  } = useUserRoleAssignments();

  const {
    data: departments,
    isLoading: departmentsLoading,
    isError: departmentsError,
    error: departmentsErrorObj,
    refetch: refetchDepartments,
  } = useDepartments();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [departmentFilter, setDepartmentFilter] = useState(ALL);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [rolesTarget, setRolesTarget] = useState<User | null>(null);
  const [departmentTarget, setDepartmentTarget] = useState<User | null>(null);
  const [companyTarget, setCompanyTarget] = useState<User | null>(null);
  const [convertTarget, setConvertTarget] = useState<User | null>(null);
  const [statusTarget, setStatusTarget] = useState<User | null>(null);

  const updateUserStatus = useUpdateUser(statusTarget?.id ?? "");

  const isLoading = usersLoading || rolesLoading || departmentsLoading;
  const isError = usersError || rolesError || departmentsError;

  const userRows = useMemo(() => {
    return (users ?? []).map((user) => {
      const assignment = roleAssignments?.find((item) => item.user_id === user.id);
      const department = departments?.find((item) => item.id === user.departmentId);

      const firstName = assignment?.first_name ?? "";
      const lastName = assignment?.last_name ?? "";
      const fullName = `${firstName} ${lastName}`.trim();

      return {
        user,
        name: fullName || assignment?.user_username || "Unnamed",
        username: assignment?.user_username ?? "—",
        department: department?.name ?? "—",
        roles: assignment?.roles ?? [],
      };
    });
  }, [users, roleAssignments, departments]);

  const departmentOptions = useMemo(
    () => [...(departments ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [departments],
  );

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return userRows.filter((row) => {
      const { user } = row;

      if (statusFilter !== ALL && String(user.isActive) !== statusFilter) return false;
      if (departmentFilter !== ALL && user.departmentId !== departmentFilter) return false;
      if (!query) return true;

      return (
        row.name.toLowerCase().includes(query) ||
        row.username.toLowerCase().includes(query) ||
        row.department.toLowerCase().includes(query) ||
        row.roles.some((role) => role.toLowerCase().includes(query))
      );
    });
  }, [userRows, search, statusFilter, departmentFilter]);

  const handleToggleStatus = async () => {
    if (!statusTarget) return;

    const nextActive = !statusTarget.isActive;

    try {
      await updateUserStatus.mutateAsync({ isActive: nextActive });
      toast.success(nextActive ? "Account activated" : "Account deactivated");
      setStatusTarget(null);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to update account status");
    }
  };

  if (!canView) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto">
        <ErrorState>
          <ErrorStateHeader>
            <ErrorStateMedia variant="icon" />
            <ErrorStateTitle>Couldn't load accounts</ErrorStateTitle>
            <ErrorStateDescription>You don't have permission to view this page.</ErrorStateDescription>
          </ErrorStateHeader>
        </ErrorState>
      </div>
    );
  }

  return (
    <div className="hr-accounts p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="HR Accounts"
        description="Manage account details, departments, and roles."
        actions={
          canCreate ? (
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              New Account
            </Button>
          ) : undefined
        }
      />

      {!isLoading && !isError && (
        <div className="hr-account-summary" aria-label="Account summary">
          <div><span>Total accounts</span><strong>{userRows.length.toLocaleString()}</strong></div>
          <div><span>Active</span><strong>{userRows.filter(({ user }) => user.isActive).length.toLocaleString()}</strong></div>
          <div><span>Inactive</span><strong>{userRows.filter(({ user }) => !user.isActive).length.toLocaleString()}</strong></div>
        </div>
      )}

      <div className="hr-account-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search accounts"
            placeholder="Search name, username, department, or role..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>

        <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
          <SelectTrigger className="w-48" aria-label="Filter by department">
            <SelectValue placeholder="All departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All departments</SelectItem>
            {departmentOptions.map((department) => (
              <SelectItem key={department.id} value={department.id}>
                {department.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && !isError && (
            <div className="hr-account-list-heading">
              <div><h2>Accounts</h2><p>Manage access for your team.</p></div>
              <span aria-live="polite">{filteredUsers.length.toLocaleString()} {filteredUsers.length === 1 ? "account" : "accounts"}</span>
            </div>
          )}
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load accounts</ErrorStateTitle>
                <ErrorStateDescription>
                  {usersErrorObj instanceof ApiError
                    ? usersErrorObj.message
                    : rolesErrorObj instanceof ApiError
                      ? rolesErrorObj.message
                      : departmentsErrorObj instanceof ApiError
                        ? departmentsErrorObj.message
                        : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  refetchUsers();
                  refetchRoles();
                  refetchDepartments();
                }}
              >
                Try again
              </Button>
            </ErrorState>
          ) : userRows.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No accounts yet</EmptyTitle>
                <EmptyDescription>Create the first account to get started.</EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Account
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : filteredUsers.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No accounts match</EmptyTitle>
                <EmptyDescription>Try a different search or filter.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredUsers.map((row) => {
                  const { user } = row;

                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.username}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.department}</TableCell>

                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {row.roles.length > 0 ? (
                            row.roles.map((role) => (
                              <Badge key={role} variant="outline">
                                {role}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge variant={user.isActive ? "outline" : "secondary"}>
                          {user.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">{formatDateTime(user.createdAt)}</TableCell>

                      <TableCell>
                        {canUpdate && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${row.name}`}>
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEditTarget(user)}>
                                <Pencil className="w-4 h-4" />
                                Edit
                              </DropdownMenuItem>

                              <DropdownMenuItem onClick={() => setRolesTarget(user)}>
                                <ShieldCheck className="w-4 h-4" />
                                Roles
                              </DropdownMenuItem>

                              {/* [Company/department/role rules,
                                  claude_prompt.txt] Rule 5: a department
                                  member changes company via the transfer
                                  flow; a system account changes it
                                  directly. */}
                              {user.departmentId !== null ? (
                                <DropdownMenuItem onClick={() => setDepartmentTarget(user)}>
                                  <Building2 className="w-4 h-4" />
                                  Change Department
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => setCompanyTarget(user)}>
                                  <Building2 className="w-4 h-4" />
                                  Change Company
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuItem onClick={() => setConvertTarget(user)}>
                                <Repeat className="w-4 h-4" />
                                {user.departmentId !== null ? "Convert to System Account" : "Convert to Department Member"}
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                onClick={() => setStatusTarget(user)}
                                className={user.isActive ? "text-destructive" : undefined}
                              >
                                {user.isActive ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                                {user.isActive ? "Deactivate" : "Activate"}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* [HR module creation flows, claude_prompt.txt] Flow 3 -- "New
          Account" now opens the new sectioned-with-review wizard instead
          of HrAccountFormDialog's create mode. HrAccountFormDialog itself
          is untouched and still used for editing below ("no changes to
          edit... flows") -- its own create-mode branches are simply no
          longer reached from here. */}
      {canCreate && <CreateAccountWizard open={formOpen} onOpenChange={setFormOpen} />}

      {canUpdate && (
        <>
          <HrAccountFormDialog
            open={editTarget !== null}
            onOpenChange={(open) => {
              if (!open) setEditTarget(null);
            }}
            userId={editTarget?.id}
          />

          <HrAccountRolesDialog
            open={rolesTarget !== null}
            onOpenChange={(open) => {
              if (!open) setRolesTarget(null);
            }}
            user={rolesTarget}
          />

          <HrAccountDepartmentDialog
            open={departmentTarget !== null}
            onOpenChange={(open) => {
              if (!open) setDepartmentTarget(null);
            }}
            user={departmentTarget}
            currentDepartmentName={
              departments?.find((department) => department.id === departmentTarget?.departmentId)?.name
            }
          />

          <HrAccountCompanyDialog
            open={companyTarget !== null}
            onOpenChange={(open) => {
              if (!open) setCompanyTarget(null);
            }}
            user={companyTarget}
          />

          <HrConvertAccountTypeDialog
            open={convertTarget !== null}
            onOpenChange={(open) => {
              if (!open) setConvertTarget(null);
            }}
            user={convertTarget}
          />

          <ConfirmDialog
            open={statusTarget !== null}
            onOpenChange={(open) => {
              if (!open) setStatusTarget(null);
            }}
            title={statusTarget?.isActive ? "Deactivate this account?" : "Activate this account?"}
            description={
              statusTarget?.isActive
                ? "This prevents the account from logging in. Account details and roles remain unchanged."
                : "This allows the account to log in again."
            }
            confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
            destructive={statusTarget?.isActive}
            loading={updateUserStatus.isPending}
            onConfirm={handleToggleStatus}
          />
        </>
      )}
    </div>
  );
}
