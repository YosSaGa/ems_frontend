
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Users,
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react";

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

import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";

import { UserFormDialog } from "./_components/PersonFormDialog.tsx";
import { UserRolesDialog } from "@/pages/admin/_components/UserRolesDialog.tsx";

import {
  useUsers,
  useUserRoleAssignments,
  useUpdateUser,
  useDeleteUser,
  type User,
} from "@/api/users.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

const ALL = "__all__";

export default function PeoplePage() {
  const { hasPermission } = useCurrentUser();

  const canView = hasPermission("user_access.read");
  const canDelete = hasPermission("user_access.delete");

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
  const [statusTarget, setStatusTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  const updateUserStatus = useUpdateUser(statusTarget?.id ?? "");
  const deleteUser = useDeleteUser();

  const isLoading = usersLoading || rolesLoading || departmentsLoading;

  const isError = usersError || rolesError || departmentsError;

  // Combine core.users with profile/account/role information.
  // The users API itself remains lightweight.
  const userRows = useMemo(() => {
    return (users ?? []).map((user) => {
      const assignment = roleAssignments?.find(
        (item) => item.user_id === user.id,
      );

      const department = departments?.find(
        (item) => item.id === user.departmentId,
      );

      const firstName = assignment?.first_name ?? "";
      const lastName = assignment?.last_name ?? "";

      const fullName = `${firstName} ${lastName}`.trim();

      return {
        user,
        name: fullName || assignment?.user_username || "Unnamed User",
        username: assignment?.user_username ?? "—",
        email: assignment?.user_email ?? "—",
        department: department?.name ?? "—",
        roles: assignment?.roles ?? [],
      };
    });
  }, [users, roleAssignments, departments]);

  const departmentOptions = useMemo(() => {
    return [...(departments ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [departments]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return userRows.filter((row) => {
      const { user } = row;

      if (
        statusFilter !== ALL &&
        String(user.isActive) !== statusFilter
      ) {
        return false;
      }

      if (
        departmentFilter !== ALL &&
        user.departmentId !== departmentFilter
      ) {
        return false;
      }

      if (!query) return true;

      return (
        row.name.toLowerCase().includes(query) ||
        row.username.toLowerCase().includes(query) ||
        row.email.toLowerCase().includes(query) ||
        row.department.toLowerCase().includes(query) ||
        row.roles.some((role) => role.toLowerCase().includes(query))
      );
    });
  }, [userRows, search, statusFilter, departmentFilter]);

  const handleToggleStatus = async () => {
    if (!statusTarget) return;

    const nextActiveStatus = !statusTarget.isActive;

    try {
      await updateUserStatus.mutateAsync({
        isActive: nextActiveStatus,
      });

      toast.success(
        nextActiveStatus ? "User activated" : "User deactivated",
      );

      setStatusTarget(null);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Failed to update user status",
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await deleteUser.mutateAsync(deleteTarget.id);

      toast.success("User deleted");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Failed to delete user",
      );
    }
  };

  if (!canView) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto">
        <ErrorState>
          <ErrorStateHeader>
            <ErrorStateMedia variant="icon" />
            <ErrorStateTitle>Couldn't load users</ErrorStateTitle>
            <ErrorStateDescription>
              You don't have permission to view this page.
            </ErrorStateDescription>
          </ErrorStateHeader>
        </ErrorState>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="User Management"
        description="Manage user profiles, login accounts, departments, and system roles."
        actions={
          <Button
            onClick={() => setFormOpen(true)}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            New User
          </Button>
        }
      />

      {/* Search and Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />

          <Input
            className="pl-9"
            placeholder="Search name, username, email, or role..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={setStatusFilter}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={departmentFilter}
          onValueChange={setDepartmentFilter}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All departments" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL}>All departments</SelectItem>

            {departmentOptions.map((department) => (
              <SelectItem
                key={department.id}
                value={department.id}
              >
                {department.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* User Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton
                  key={index}
                  className="h-12 w-full rounded-lg"
                />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>
                  Couldn't load users
                </ErrorStateTitle>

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

                <EmptyTitle>No users yet</EmptyTitle>

                <EmptyDescription>
                  Create the first user account to get started.
                </EmptyDescription>
              </EmptyHeader>

              <EmptyContent>
                <Button
                  size="sm"
                  onClick={() => setFormOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  New User
                </Button>
              </EmptyContent>
            </Empty>
          ) : filteredUsers.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>

                <EmptyTitle>No users match</EmptyTitle>

                <EmptyDescription>
                  Try a different search or filter.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Email</TableHead>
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
                      <TableCell className="font-medium">
                        {row.name}
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {row.username}
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {row.email}
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {row.department}
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {row.roles.length > 0 ? (
                            row.roles.map((role) => (
                              <Badge
                                key={role}
                                variant="outline"
                              >
                                {role}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              —
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell>
                        <StatusBadge
                          value={user.isActive ? "active" : "inactive"}
                        />
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {formatDateTime(user.createdAt)}
                      </TableCell>

                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>

                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => setEditTarget(user)}
                            >
                              <Pencil className="w-4 h-4" />
                              Edit
                            </DropdownMenuItem>

                            <DropdownMenuItem
                              onClick={() => setRolesTarget(user)}
                            >
                              <ShieldCheck className="w-4 h-4" />
                              Roles
                            </DropdownMenuItem>

                            <DropdownMenuItem
                              onClick={() => setStatusTarget(user)}
                            >
                              {user.isActive ? (
                                <PowerOff className="w-4 h-4" />
                              ) : (
                                <Power className="w-4 h-4" />
                              )}

                              {user.isActive ? "Deactivate" : "Activate"}
                            </DropdownMenuItem>

                            {canDelete && (
                              <DropdownMenuItem
                                onClick={() => setDeleteTarget(user)}
                                className="text-destructive"
                              >
                                <Trash2 className="w-4 h-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create User */}
      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
      />

      {/* Edit User */}
      <UserFormDialog
        open={editTarget !== null}
        onOpenChange={(open: boolean) => {
          if (!open) setEditTarget(null);
        }}
        userId={editTarget?.id}
      />

      {/* User Roles */}
      <UserRolesDialog
        open={rolesTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRolesTarget(null);
        }}
        user={rolesTarget}
      />

      {/* Activate / Deactivate */}
      <ConfirmDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={
          statusTarget?.isActive
            ? `Deactivate ${statusTarget?.id}?`
            : `Activate ${statusTarget?.id}?`
        }
        description={
          statusTarget?.isActive
            ? "This prevents the user from logging in. Their account and roles will remain unchanged."
            : "This allows the user to log in again."
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        destructive={statusTarget?.isActive}
        loading={updateUserStatus.isPending}
        onConfirm={handleToggleStatus}
      />

      {/* Delete User */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this user?"
        description="This permanently removes the user account and associated user data. This action cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deleteUser.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}