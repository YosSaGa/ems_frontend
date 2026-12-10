
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Building2, Users, BriefcaseBusiness, ShieldCheck, CheckCircle2, Search, X } from "lucide-react";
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

import { ApiError } from "@/api/client.ts";
import { useDepartments, type Department } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";

import { CreateDepartmentDialog } from "./_components/CreateDepartmentDialog.tsx";

// [HR module creation flows, claude_prompt.txt] Flow 1 -- its own page
// inside the HR module (not the existing Admin Departments page, which
// this round does not touch). List + create only: no edit/deactivate/
// delete actions here, per "no changes to edit, deactivate or delete
// flows". Gated the same way HrAccountsPage already gates itself
// (user_access.* permissions), matching the backend guards this round
// adds to every /departments route.
export default function DepartmentsPage() {
  const { hasPermission } = useCurrentUser();
  const navigate = useNavigate();

  const canView = hasPermission("user_access.read");
  const canCreate = hasPermission("user_access.create");

  const { data: departments, isLoading, isError, error, refetch } = useDepartments();
  const { data: companies } = useCompanies();
  const companyName = useCallback(
    (companyId: string) => companies?.find((c) => c.id === companyId)?.name ?? "—",
    [companies],
  );

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [justCreated, setJustCreated] = useState<Department | null>(null);

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments ?? [];
    return (departments ?? []).filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.description ?? "").toLowerCase().includes(q) ||
        companyName(d.companyId).toLowerCase().includes(q),
    );
  }, [departments, search, companyName]);

  const { activeCount, totalEmployees } = useMemo(() => {
    let active = 0;
    let emp = 0;
    for (const d of departments ?? []) {
      if (d.isActive) active += 1;
      emp += Number(d.employeeCount ?? 0);
    }
    return { activeCount: active, totalEmployees: emp };
  }, [departments]);

  const goCreateRole = () => {
    if (!justCreated) return;
    navigate(`/hr/roles?departmentId=${justCreated.id}&departmentName=${encodeURIComponent(justCreated.name)}`);
  };

  if (!canView) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto">
        <ErrorState>
          <ErrorStateHeader>
            <ErrorStateMedia variant="icon" />
            <ErrorStateTitle>Couldn't load departments</ErrorStateTitle>
            <ErrorStateDescription>You don't have permission to view this page.</ErrorStateDescription>
          </ErrorStateHeader>
        </ErrorState>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Departments"
        description="Create departments to organize users and employees."
        actions={
          canCreate ? (
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              New Department
            </Button>
          ) : undefined
        }
      />

      {justCreated && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-4 flex items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-medium">"{justCreated.name}"</span> was created. Create a role for this department now?
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={goCreateRole} className="gap-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                Create a Role
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setJustCreated(null)} aria-label="Dismiss">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && departments && (
        <StatStrip columns={3}>
          <StatCard label="Total Departments" value={departments.length} icon={Building2} />
          <StatCard label="Active" value={activeCount} icon={CheckCircle2} tone="turquoise" />
          <StatCard label="Total Employees" value={totalEmployees} icon={Users} />
        </StatStrip>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search departments"
            placeholder="Search code, department, or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && !isError && departments && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Departments</h2>
                <p>Organization units and assigned headcount.</p>
              </div>
              <span aria-live="polite">
                {filteredDepartments.length.toLocaleString()} {filteredDepartments.length === 1 ? "department" : "departments"}
              </span>
            </div>
          )}
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load departments</ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError ? error.message : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : !departments || departments.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 />
                </EmptyMedia>
                <EmptyTitle>No departments yet</EmptyTitle>
                <EmptyDescription>Create a department to organize your users and employees.</EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Department
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : filteredDepartments.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 />
                </EmptyMedia>
                <EmptyTitle>No departments match</EmptyTitle>
                <EmptyDescription>Try a different search term.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Employees</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredDepartments.map((department) => (
                  <TableRow key={department.id}>
                    <TableCell className="font-mono text-sm text-[#475569]">{department.code}</TableCell>
                    <TableCell className="font-medium text-[#0b1e36]">{department.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{companyName(department.companyId)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{department.description ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">
                      <span className="inline-flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        {department.userCount}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <span className="inline-flex items-center gap-2 text-sm">
                        <BriefcaseBusiness className="w-4 h-4 text-muted-foreground" />
                        {department.employeeCount}
                      </span>
                    </TableCell>
                    <TableCell>
                      {department.isActive ? (
                        <Badge variant="secondary">Active</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {canCreate && (
        <CreateDepartmentDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          onCreated={(department) => setJustCreated(department)}
        />
      )}
    </div>
  );
}
