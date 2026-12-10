
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Lock, ShieldCheck, Plus, Search } from "lucide-react";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";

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
  const [search, setSearch] = useState("");

  const departmentName = useCallback(
    (departmentId: string | null) =>
      departments?.find((d) => d.id === departmentId)?.name ?? "—",
    [departments],
  );

  // [Company/department/role rules, claude_prompt.txt] Part 1.3: "shows
  // the company of each department role (derived through its
  // department) and shows system roles as having none." Derived
  // entirely client-side from data this page already fetches -- no
  // backend change needed for this.
  const companyName = useCallback(
    (departmentId: string | null) => {
      const department = departments?.find((d) => d.id === departmentId);
      if (!department) return "—";
      return companies?.find((c) => c.id === department.companyId)?.name ?? "—";
    },
    [departments, companies],
  );

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles ?? [];
    return (roles ?? []).filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        (!r.isSystemRole && companyName(r.departmentId).toLowerCase().includes(q)) ||
        (!r.isSystemRole && departmentName(r.departmentId).toLowerCase().includes(q)),
    );
  }, [roles, search, companyName, departmentName]);

  const { systemRolesCount, deptRolesCount } = useMemo(() => {
    let sys = 0;
    let dept = 0;
    for (const r of roles ?? []) {
      if (r.isSystemRole) sys += 1;
      else dept += 1;
    }
    return { systemRolesCount: sys, deptRolesCount: dept };
  }, [roles]);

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

      {canView && !isLoading && !isError && roles && (
        <StatStrip columns={3}>
          <StatCard label="Total Roles" value={roles.length} icon={ShieldCheck} />
          <StatCard label="Department Roles" value={deptRolesCount} icon={Building2} tone="turquoise" />
          <StatCard label="System Roles" value={systemRolesCount} icon={Lock} />
        </StatStrip>
      )}

      {canView && (
        <div className="cirrus-filters flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              aria-label="Search roles"
              placeholder="Search role, description, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {canView && !isLoading && !isError && roles && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Roles</h2>
                <p>Department and system roles configured in the workspace.</p>
              </div>
              <span aria-live="polite">
                {filteredRoles.length.toLocaleString()} {filteredRoles.length === 1 ? "role" : "roles"}
              </span>
            </div>
          )}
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
          ) : filteredRoles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck />
                </EmptyMedia>
                <EmptyTitle>No roles match</EmptyTitle>
                <EmptyDescription>Try a different search term.</EmptyDescription>
              </EmptyHeader>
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
                {filteredRoles.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-[#0b1e36]">{r.name}</TableCell>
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
                    <TableCell className="text-sm tabular-nums">{r.userCount}</TableCell>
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
