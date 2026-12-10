import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Power,
  PowerOff,
  ShieldCheck,
  Building2,
  Layers,
  Cpu,
  MoreHorizontal,
  AlertCircle,
  ChevronRight,
  Search,
  X,
} from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { RoleBadge } from "@/components/shared/RoleBadge.tsx";
import { DepartmentFormDialog } from "./_components/DepartmentFormDialog.tsx";

import { useCompanies } from "@/api/companies.ts";
import {
  useDepartments,
  useUpdateDepartmentStatus,
  type Department,
} from "@/api/departments.ts";
import { useRoles, type Role } from "@/api/roles.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

export default function DepartmentsPage() {
  const navigate = useNavigate();
  const { hasPermission } = useCurrentUser();
  const canManage =
    hasPermission("user_access.update") || hasPermission("user_access.create");
  const canViewRoles = hasPermission("settings.read");
  const canCreateRole = canViewRoles && hasPermission("settings.update");

  const {
    data: companies,
    isLoading: companiesLoading,
    isError: companiesError,
    refetch: refetchCompanies,
  } = useCompanies(true);
  const {
    data: departments,
    isLoading: departmentsLoading,
    isError: departmentsError,
    refetch: refetchDepartments,
  } = useDepartments();
  const {
    data: roles,
    isLoading: rolesLoading,
    isError: rolesError,
    refetch: refetchRoles,
  } = useRoles();

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Department | null>(null);
  const [defaultCompanyId, setDefaultCompanyId] = useState<string | undefined>(
    undefined,
  );
  const [statusTarget, setStatusTarget] = useState<Department | null>(null);
  const [search, setSearch] = useState("");
  const [collapsedCompanies, setCollapsedCompanies] = useState<Set<string>>(
    () => new Set(),
  );

  const updateStatus = useUpdateDepartmentStatus(statusTarget?.id ?? "");

  const systemRoles = useMemo(
    () => (roles ?? []).filter((r) => r.isSystemRole),
    [roles],
  );

  const departmentsByCompany = useMemo(() => {
    const map = new Map<string, Department[]>();
    for (const d of departments ?? []) {
      const list = map.get(d.companyId) ?? [];
      list.push(d);
      map.set(d.companyId, list);
    }
    return map;
  }, [departments]);

  const query = search.trim().toLocaleLowerCase();
  const visibleCompanies = (companies ?? [])
    .map((company) => {
      const allDepartments = departmentsByCompany.get(company.id) ?? [];
      const companyMatches =
        !query || company.name.toLocaleLowerCase().includes(query);
      const matchingDepartments = companyMatches
        ? allDepartments
        : allDepartments.filter((department) =>
            `${department.name} ${department.code}`
              .toLocaleLowerCase()
              .includes(query),
          );
      return {
        company,
        allDepartments,
        matchingDepartments,
        visible: companyMatches || matchingDepartments.length > 0,
      };
    })
    .filter((item) => item.visible);

  const orderedCompanies = [
    ...visibleCompanies.filter((item) => item.allDepartments.length > 0),
    ...visibleCompanies.filter((item) => item.allDepartments.length === 0),
  ];

  const rolesByDepartment = useMemo(() => {
    const map = new Map<string, typeof roles>();
    for (const r of roles ?? []) {
      if (r.departmentId == null) continue;
      const list = map.get(r.departmentId) ?? [];
      list.push(r);
      map.set(r.departmentId, list);
    }
    return map;
  }, [roles]);

  const handleOpenCreate = (companyId?: string) => {
    setEditTarget(null);
    setDefaultCompanyId(companyId);
    setFormOpen(true);
  };

  const handleOpenEdit = (department: Department) => {
    setEditTarget(department);
    setDefaultCompanyId(undefined);
    setFormOpen(true);
  };

  const toggleCompany = (companyId: string) => {
    setCollapsedCompanies((current) => {
      const next = new Set(current);
      if (next.has(companyId)) next.delete(companyId);
      else next.add(companyId);
      return next;
    });
  };

  const openRoleCreation = (department: Department) => {
    const params = new URLSearchParams({
      departmentId: department.id,
      departmentName: department.name,
    });
    navigate(`/hr/roles?${params.toString()}`);
  };

  const roleBadge = (role: Role, large = false) => {
    const label = `${role.name} · ${role.userCount} holder(s)`;
    return (
      <span key={role.id} title={label} aria-label={label}>
        <RoleBadge
          name={role.name}
          isSystem={role.isSystemRole}
          count={role.userCount}
          className={
            large
              ? "max-w-full whitespace-normal break-words px-3 py-1.5 text-sm"
              : "max-w-full whitespace-normal break-words"
          }
        />
      </span>
    );
  };

  const departmentActions = (department: Department) =>
    canManage && (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${department.name}`}
          >
            <MoreHorizontal className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => handleOpenEdit(department)}>
            <Pencil className="size-3.5" aria-hidden="true" /> Edit department
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setStatusTarget(department)}
            variant={department.isActive ? "destructive" : "default"}
          >
            {department.isActive ? (
              <>
                <PowerOff className="size-3.5" aria-hidden="true" /> Deactivate
              </>
            ) : (
              <>
                <Power className="size-3.5" aria-hidden="true" /> Activate
              </>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

  const departmentRolesContent = (department: Department) => {
    const departmentRoles = rolesByDepartment.get(department.id) ?? [];
    return (
      <div className="flex flex-col items-start gap-1.5 md:flex-row md:items-center md:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {departmentRoles.length === 0 ? (
            <span className="text-xs text-muted-foreground">No roles yet</span>
          ) : (
            departmentRoles.map((role) => roleBadge(role!))
          )}
        </div>
        {canCreateRole && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => openRoleCreation(department)}
            className="h-7 shrink-0 gap-1 px-2 text-xs text-primary"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add role
          </Button>
        )}
      </div>
    );
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    try {
      await updateStatus.mutateAsync({ isActive: !statusTarget.isActive });
      toast.success(
        statusTarget.isActive ? "Department deactivated" : "Department activated",
      );
      setStatusTarget(null);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update department",
      );
    }
  };

  const isLoading = companiesLoading || departmentsLoading || rolesLoading;
  const hasError = companiesError || departmentsError || rolesError;
  const handleRetry = () => {
    if (companiesError) refetchCompanies();
    if (departmentsError) refetchDepartments();
    if (rolesError) refetchRoles();
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Departments"
        description="Departments organized by company, with assigned roles and member counts."
        actions={
          canManage ? (
            <Button onClick={() => handleOpenCreate()} className="gap-1.5">
              <Plus className="size-3.5" /> New Department
            </Button>
          ) : undefined
        }
      />

      <StatStrip>
        <StatCard
          label="Companies"
          value={companiesLoading || companiesError ? "—" : (companies ?? []).length}
          icon={Building2}
          tone="turquoise"
        />
        <StatCard
          label="Departments"
          value={
            departmentsLoading || departmentsError ? "—" : (departments ?? []).length
          }
          icon={Layers}
        />
        <StatCard
          label="Department Roles"
          value={
            rolesLoading || rolesError
              ? "—"
              : (roles ?? []).length - systemRoles.length
          }
          icon={ShieldCheck}
        />
        <StatCard
          label="System Roles"
          value={rolesLoading || rolesError ? "—" : systemRoles.length}
          icon={Cpu}
        />
      </StatStrip>

      <div className="relative max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            if (event.target.value.trim()) setCollapsedCompanies(new Set());
          }}
          placeholder="Search companies or departments..."
          aria-label="Search companies or departments"
          className="bg-card pl-9 pr-9"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {query && !isLoading && !hasError && (
        <p role="status" className="text-xs text-muted-foreground">
          {visibleCompanies.length} companies ·{" "}
          {visibleCompanies.reduce(
            (sum, item) => sum + item.matchingDepartments.length,
            0,
          )}{" "}
          departments shown
        </p>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : hasError ? (
        <div className="rounded-xl border border-border/90 bg-card p-8 text-center space-y-2">
          <AlertCircle
            className="size-6 mx-auto text-status-danger"
            aria-hidden="true"
          />
          <p className="text-[13px] font-medium">Could not load departments</p>
          <p className="text-xs text-muted-foreground">
            Check your connection and make sure the backend is running.
          </p>
          <Button size="sm" variant="outline" onClick={handleRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          {/* System roles -- no department, outside every company */}
          <section className="rounded-xl border border-border/90 border-l-[3px] border-l-primary bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 border-b border-border bg-muted/40">
              <div className="flex items-center gap-2.5">
                <Cpu className="size-[18px] text-primary shrink-0" aria-hidden="true" />
                <h2 className="text-base font-semibold text-foreground">
                  System Roles
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                Organization-wide · No department
              </span>
            </div>
            <div className="px-5 py-4 flex flex-wrap gap-2.5">
              {systemRoles.length === 0 ? (
                <p className="text-xs text-muted-foreground">No system roles yet.</p>
              ) : (
                systemRoles.map((role) => roleBadge(role, true))
              )}
            </div>
            <p className="px-5 pb-4 text-xs text-muted-foreground">
              Numbers indicate current role holders.
            </p>
          </section>

          {query && orderedCompanies.length === 0 && (
            <p
              role="status"
              className="rounded-xl border bg-card p-5 text-sm text-muted-foreground"
            >
              No companies or departments match your search.
            </p>
          )}

          {orderedCompanies.map(
            ({
              company,
              allDepartments,
              matchingDepartments: companyDepartments,
            }) => {
              if (allDepartments.length === 0) {
                return (
                  <details
                    key={company.id}
                    className="group rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)]"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                      <Building2
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 break-words text-[13px] font-semibold text-foreground">
                        {company.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        0 departments
                      </span>
                    </summary>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
                      <p className="text-xs text-muted-foreground">
                        No departments created in this company yet.
                      </p>
                      {canManage && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1"
                          onClick={() => handleOpenCreate(company.id)}
                        >
                          <Plus className="size-3.5" aria-hidden="true" /> Add
                          department
                        </Button>
                      )}
                    </div>
                  </details>
                );
              }
              return (
                <section
                  key={company.id}
                  className="rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)] overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleCompany(company.id)}
                      aria-expanded={!collapsedCompanies.has(company.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <ChevronRight
                        className={`size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${
                          !collapsedCompanies.has(company.id) ? "rotate-90" : ""
                        }`}
                        aria-hidden="true"
                      />
                      <Building2
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words text-[13px] font-semibold text-foreground">
                        {company.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground font-mono tabular-nums">
                        {query &&
                        companyDepartments.length !== allDepartments.length
                          ? `${companyDepartments.length} / `
                          : ""}
                        {allDepartments.length}{" "}
                        {allDepartments.length === 1
                          ? "department"
                          : "departments"}
                      </span>
                    </button>
                    {canManage && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 bg-card shrink-0"
                        onClick={() => handleOpenCreate(company.id)}
                      >
                        <Plus className="size-3.5" aria-hidden="true" /> Add
                        department
                      </Button>
                    )}
                  </div>
                  {!collapsedCompanies.has(company.id) && (
                    <>
                      <div className="hidden md:block">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Department</TableHead>
                              <TableHead>Department Roles</TableHead>
                              <TableHead className="text-right">Members</TableHead>
                              <TableHead>Status</TableHead>
                              {canManage && (
                                <TableHead className="w-12">
                                  <span className="sr-only">Actions</span>
                                </TableHead>
                              )}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {companyDepartments.map((department) => (
                              <TableRow key={department.id}>
                                <TableCell>
                                  <div className="font-medium text-foreground">
                                    {department.name}
                                  </div>
                                  <div className="font-mono text-[11px] text-muted-foreground">
                                    {department.code}
                                  </div>
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                  {departmentRolesContent(department)}
                                </TableCell>
                                <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                                  {department.userCount}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      department.isActive ? "success" : "secondary"
                                    }
                                  >
                                    {department.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </TableCell>
                                {canManage && (
                                  <TableCell>{departmentActions(department)}</TableCell>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <ul className="divide-y divide-border md:hidden">
                        {companyDepartments.map((department) => (
                          <li key={department.id} className="space-y-3 px-4 py-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="break-words font-semibold">
                                  {department.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {department.code}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <Badge
                                  variant={
                                    department.isActive ? "success" : "secondary"
                                  }
                                >
                                  {department.isActive ? "Active" : "Inactive"}
                                </Badge>
                                {departmentActions(department)}
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Members: {department.userCount}
                            </p>
                            <div className="space-y-1.5">
                              <p className="text-xs font-medium text-muted-foreground">
                                Department Roles
                              </p>
                              {departmentRolesContent(department)}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              );
            },
          )}
        </>
      )}

      <DepartmentFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        department={editTarget}
        defaultCompanyId={defaultCompanyId}
      />

      <ConfirmDialog
        open={statusTarget !== null}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={
          statusTarget?.isActive
            ? "Deactivate this department?"
            : "Activate this department?"
        }
        description={
          statusTarget?.isActive
            ? "Members and roles are kept, but it's hidden from new assignments."
            : "Makes the department available again."
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        destructive={statusTarget?.isActive}
        loading={updateStatus.isPending}
        onConfirm={handleToggleStatus}
      />
    </div>
  );
}
