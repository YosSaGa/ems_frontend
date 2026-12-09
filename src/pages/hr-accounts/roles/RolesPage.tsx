
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldCheck, Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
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

import { useRoles } from "@/api/roles.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

import { CreateRoleWizard } from "./_components/CreateRoleWizard.tsx";

// [HR module creation flows, claude_prompt.txt] Flow 2 -- its own page
// inside the HR module (not the existing Admin RolesPage, untouched by
// this round). List only: no edit/delete here, per "no changes to edit,
// deactivate or delete flows" -- the existing Admin Roles & Permissions
// page remains the place to manage an already-created role.
export default function RolesPage() {
  const { hasPermission } = useCurrentUser();
  const [searchParams] = useSearchParams();

  const canView = hasPermission("settings.read");
  const canCreate = hasPermission("settings.update");

  const { data: roles, isLoading, isError, error, refetch } = useRoles();
  const { data: departments } = useDepartments();
  const { data: companies } = useCompanies();

  // [Flow 1 -> Flow 2 handoff] "Create a Role" from DepartmentsPage links
  // here with ?departmentId=...&departmentName=... -- opens this wizard
  // pre-filled, straight away, rather than requiring an extra click.
  // Read once as the initial value only: reading searchParams directly in
  // the `open` prop would reopen the wizard on every render after the
  // user closes it, since the query string itself doesn't change when
  // they do.
  const preselectedDepartmentId = searchParams.get("departmentId") ?? undefined;
  const preselectedDepartmentName = searchParams.get("departmentName");

  const [formOpen, setFormOpen] = useState(() => !!preselectedDepartmentId);

  const departmentName = (departmentId: string | null) =>
    departments?.find((d) => d.id === departmentId)?.name ?? "—";

  // [Company/department/role rules, claude_prompt.txt] Part 1.3: "shows
  // the company of each department role (derived through its
  // department) and shows system roles as having none." Derived
  // entirely client-side from data this page already fetches -- no
  // backend change needed for this.
  const companyName = (departmentId: string | null) => {
    const department = departments?.find((d) => d.id === departmentId);
    if (!department) return "—";
    return companies?.find((c) => c.id === department.companyId)?.name ?? "—";
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Roles"
        description={
          preselectedDepartmentName
            ? `Create roles for departments. Opening a new role for "${preselectedDepartmentName}".`
            : "Create roles for departments, or a system role if you're an Owner or Admin."
        }
        actions={
          canCreate ? (
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              New Role
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardContent className="p-0">
          {!canView ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load roles</ErrorStateTitle>
                <ErrorStateDescription>You don't have permission to view this page.</ErrorStateDescription>
              </ErrorStateHeader>
            </ErrorState>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load roles</ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError ? error.message : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : !roles || roles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck />
                </EmptyMedia>
                <EmptyTitle>No roles yet</EmptyTitle>
                <EmptyDescription>Create a role to get started.</EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Role
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Users</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.description ?? "—"}</TableCell>
                    <TableCell>
                      {r.isSystemRole ? <Badge variant="secondary">System</Badge> : <Badge variant="outline">Department</Badge>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.isSystemRole ? "—" : companyName(r.departmentId)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {r.isSystemRole ? "—" : departmentName(r.departmentId)}
                    </TableCell>
                    <TableCell className="text-sm">{r.userCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {canCreate && (
        <CreateRoleWizard open={formOpen} onOpenChange={setFormOpen} initialDepartmentId={preselectedDepartmentId} />
      )}
    </div>
  );
}
