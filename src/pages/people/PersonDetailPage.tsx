import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Power, PowerOff, Trash2, ShieldCheck, Wallet, ClipboardList, Clock, TrendingUp, Banknote, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { UserFormDialog } from "./_components/PersonFormDialog.tsx";
import { UserRolesDialog } from "@/pages/admin/_components/UserRolesDialog.tsx";
import { useTeamMember, useUpdateTeamMember, useDeleteTeamMember } from "@/api/team-members.ts";
import { useUsers, useUserRoleAssignments, useUpdateUser, useDeleteUser } from "@/api/users.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { useCurrentCompensation } from "@/api/compensation.ts";
import { useWorkAssignments } from "@/api/work-assignments.ts";
import { useWorkSessions } from "@/api/work-sessions.ts";
import { useWorkProgressUpdates } from "@/api/work-progress.ts";
import { usePayrollRecords } from "@/api/payroll.ts";
import { useProjects } from "@/api/projects.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useScheduledJobs } from "@/api/scheduled-jobs.ts";
import { describeWorkTarget } from "@/lib/work-target.ts";
import { ApiError } from "@/api/client.ts";
import { mergePeople } from "./people.ts";

// [One people page] Base is the old EmployeeDetailPage.tsx -- the HR/
// history sections (Compensation, Work Assignments, Work Sessions,
// Progress Updates, Payroll Records) are reused unchanged and shown only
// when the person is an employee. Added for a person who can log in:
// the role-assignment dialog (UserRolesDialog, reused exactly as-is from
// the old Users screens) and a login Active/Inactive toggle -- a REAL,
// separate core.users column from the employee's own Deactivate/Reactivate
// status (core.users.status vs core.users.is_active; confirmed in the
// entity/migration code, not assumed), so both controls are genuinely
// independent, not a duplicate of the same switch.
export default function PersonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission } = useCurrentUser();
  const canDeleteEmployee = hasPermission("team_members.delete");
  // [Complete the merged people page, decision 4] The counterpart
  // permission for a login-only person -- ems-backend's new
  // DELETE /user-access/users/:id (PROGRESS_LOG.md v42).
  const canDeleteLogin = hasPermission("user_access.delete");

  const { data: employee, isLoading: employeeLoading } = useTeamMember(id);
  const { data: users, isLoading: usersLoading } = useUsers();
  const { data: roleAssignments } = useUserRoleAssignments();
  const updateEmployee = useUpdateTeamMember(id ?? "");
  const deleteEmployee = useDeleteTeamMember();
  const deleteLoginOnlyUser = useDeleteUser();
  const updateUser = useUpdateUser(id ?? "");

  // This person might be employee-only (found via useTeamMember above,
  // exists even if useUsers() never returns them) or login-only (absent
  // from useTeamMember -- only reachable through the users list). Build
  // the same merged shape the list page uses so this page treats both
  // cases identically rather than re-deriving the logic.
  const employeeList = useMemo(() => (employee ? [employee] : []), [employee]);
  const person = useMemo(() => mergePeople(employeeList, users, roleAssignments).find((p) => p.id === id), [employeeList, users, roleAssignments, id]);

  const isLoading = employeeLoading || usersLoading;

  const { data: currentComp } = useCurrentCompensation(person?.isEmployee ? id : undefined);
  const { data: assignments } = useWorkAssignments(person?.isEmployee && id ? { teamMemberId: id } : undefined);
  const { data: sessions } = useWorkSessions(person?.isEmployee && id ? { teamMemberId: id } : undefined);
  const { data: progressUpdates } = useWorkProgressUpdates(person?.isEmployee && id ? { teamMemberId: id } : undefined);
  const { data: payrollRecords } = usePayrollRecords(person?.isEmployee && id ? { employeeId: id } : undefined);

  const { data: projects } = useProjects();
  const { data: workOrders } = useWorkOrders();
  const { data: scheduledJobs } = useScheduledJobs();
  const lookups = { projects, workOrders, scheduledJobs };

  const [formOpen, setFormOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [confirmToggleEmployee, setConfirmToggleEmployee] = useState(false);
  const [confirmToggleLogin, setConfirmToggleLogin] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleToggleEmployeeStatus = async () => {
    if (!employee) return;
    try {
      await updateEmployee.mutateAsync({ status: employee.status === "active" ? "inactive" : "active" });
      toast.success(employee.status === "active" ? "Employee deactivated" : "Employee reactivated");
      setConfirmToggleEmployee(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update status");
    }
  };

  const handleToggleLoginActive = async () => {
    if (!person?.user) return;
    try {
      await updateUser.mutateAsync({ isActive: !person.user.isActive });
      toast.success(person.user.isActive ? "Login deactivated" : "Login reactivated");
      setConfirmToggleLogin(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update login status");
    }
  };

  // [Complete the merged people page, decision 4] Same per-kind endpoint
  // choice as PeoplePage.tsx's own row-level Delete action.
  const handleDelete = async () => {
    if (!person) return;
    try {
      if (person.isEmployee) {
        await deleteEmployee.mutateAsync(person.id);
      } else {
        await deleteLoginOnlyUser.mutateAsync(person.id);
      }
      toast.success("Person deleted");
      navigate("/admin/users");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete");
    }
  };

  if (isLoading || !person) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  // [Complete the merged people page, decision 4] v41's own gap (no
  // DELETE /user-access/users/:id existed) is closed as of PROGRESS_LOG.md
  // v42 -- Delete is now shown for every person, gated on whichever
  // permission applies to their kind.
  const canDelete = person.isEmployee ? canDeleteEmployee : canDeleteLogin;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <Link to="/admin/users" className="text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors inline-flex items-center gap-1.5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Users
      </Link>

      <PageHeader
        title={person.name}
        description={
          // [One person, one set of fields, claude_prompt.txt] Job
          // title/department can now be set for any person, not just an
          // employee -- shown here whenever either is filled, regardless
          // of the Employee switch; falls back to email only when both are
          // genuinely empty.
          person.jobTitle || person.department
            ? [person.jobTitle, person.department].filter(Boolean).join(" · ")
            : person.email ?? undefined
        }
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge value={person.status} />
            <Button size="sm" variant="outline" onClick={() => setFormOpen(true)} className="gap-2">
              <Pencil className="w-4 h-4" />
              Edit
            </Button>
            {person.isEmployee && (
              <Button size="sm" variant={employee?.status === "active" ? "outline" : "default"} onClick={() => setConfirmToggleEmployee(true)} className="gap-2">
                {employee?.status === "active" ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                {employee?.status === "active" ? "Deactivate" : "Reactivate"}
              </Button>
            )}
            {person.canLogin && (
              <>
                <Button size="sm" variant="outline" onClick={() => setRolesOpen(true)} className="gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  Roles
                </Button>
                <Button size="sm" variant={person.user?.isActive ? "outline" : "default"} onClick={() => setConfirmToggleLogin(true)} className="gap-2">
                  {person.user?.isActive ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                  {person.user?.isActive ? "Deactivate Login" : "Reactivate Login"}
                </Button>
              </>
            )}
            {canDelete && (
              <Button size="sm" variant="outline" onClick={() => setConfirmDelete(true)} className="gap-2 text-destructive hover:text-destructive">
                <Trash2 className="w-4 h-4" />
                Delete
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Email</div>
            <div className="font-medium text-[#0b1e36] mt-0.5">{person.email ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Phone</div>
            <div className="font-medium text-[#0b1e36] mt-0.5 tabular-nums">{employee?.phone ?? person.user?.phone ?? "—"}</div>
          </div>
          {
            // [One person, one set of fields, claude_prompt.txt] decision
            // 3: every one of decision 1's HR fields, shown for every
            // person (empty only when not filled) -- no longer gated on
            // person.isEmployee. Sourced from the already-merged `person`
            // fields (people.ts), which carry these for a login-only
            // person too as of v43, not the employee-only `employee` object.
          }
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Job Title</div>
            <div className="font-medium text-[#0b1e36] mt-0.5">{person.jobTitle ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Department</div>
            <div className="font-medium text-[#0b1e36] mt-0.5">{person.department ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Employment Type</div>
            <div className="font-medium text-[#0b1e36] mt-0.5 capitalize">{person.employmentType?.replace(/_/g, " ") ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Start Date</div>
            <div className="font-medium text-[#0b1e36] mt-0.5 tabular-nums">{person.startDate ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Address</div>
            <div className="font-medium text-[#0b1e36] mt-0.5">{person.address ?? "—"}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Location</div>
            <div className="font-medium text-[#0b1e36] mt-0.5">{[person.city, person.country].filter(Boolean).join(", ") || "—"}</div>
          </div>
          {person.employeeCode != null && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Employee Code</div>
              <div className="font-medium text-[#0b1e36] mt-0.5 tabular-nums">{person.employeeCode}</div>
            </div>
          )}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">Login</div>
            {person.canLogin ? (
              <div className="flex items-center gap-1.5">
                <span>{person.email ?? person.id}</span>
                <StatusBadge value={person.user?.isActive ? "active" : "inactive"} />
              </div>
            ) : (
              <span className="text-muted-foreground">No login account</span>
            )}
          </div>
          {person.canLogin && person.roles.length > 0 && (
            <div>
              <div className="text-muted-foreground text-xs">Roles</div>
              <div>{person.roles.join(", ")}</div>
            </div>
          )}
          {person.notes && (
            <div className="col-span-full">
              <div className="text-muted-foreground text-xs">Notes</div>
              <div>{person.notes}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {person.isEmployee && (
        <div className="grid sm:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  Compensation
                </span>
                <Link to={`/hr/compensation?employeeId=${id}`} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentComp ? (
                <div className="text-sm">
                  <div className="font-medium text-lg">{Number(currentComp.baseSalary).toLocaleString()}</div>
                  <div className="text-muted-foreground">
                    {currentComp.compensationType} · {currentComp.paymentFrequency} · effective {currentComp.effectiveDate}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">No compensation on file yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4" />
                  Work Assignments
                </span>
                <Link to="/team/assignments" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!assignments || assignments.length === 0 ? (
                <p className="text-muted-foreground text-sm">No assignments yet.</p>
              ) : (
                <div className="space-y-1.5 text-sm">
                  {assignments.slice(0, 5).map((a) => {
                    const desc = describeWorkTarget(a, lookups);
                    return (
                      <div key={a.id}>
                        {desc?.kind}: {desc?.label}
                        {a.isPrimary && <span className="text-xs text-muted-foreground"> · Primary</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Recent Work Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!sessions || sessions.length === 0 ? (
                <p className="text-muted-foreground text-sm">No work sessions yet.</p>
              ) : (
                <div className="space-y-1.5 text-sm">
                  {sessions.slice(0, 5).map((s) => (
                    <div key={s.id} className="flex items-center justify-between">
                      <span>{describeWorkTarget(s, lookups)?.label ?? "—"}</span>
                      <StatusBadge value={s.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Recent Progress Updates
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!progressUpdates || progressUpdates.length === 0 ? (
                <p className="text-muted-foreground text-sm">No progress updates yet.</p>
              ) : (
                <div className="space-y-1.5 text-sm">
                  {progressUpdates.slice(0, 5).map((p) => (
                    <div key={p.id}>
                      {p.progressPercent !== null && <span className="font-medium">{p.progressPercent}% </span>}
                      {p.notes ?? p.status ?? "—"}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="sm:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Banknote className="w-4 h-4" />
                Payroll Records
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!payrollRecords || payrollRecords.length === 0 ? (
                <p className="text-muted-foreground text-sm">No payroll records yet -- add compensation, then run a payroll period.</p>
              ) : (
                <div className="space-y-1.5 text-sm">
                  {payrollRecords.slice(0, 5).map((r) => (
                    <div key={r.id} className="flex items-center justify-between">
                      <span>
                        {r.payPeriodStart} — {r.payPeriodEnd}
                      </span>
                      <span className="flex items-center gap-2">
                        {r.netPay ? Number(r.netPay).toLocaleString() : "—"}
                        <StatusBadge value={r.status} />
                        {r.payrollPeriodId && (
                          <Link to={`/hr/payroll-periods/${r.payrollPeriodId}`} className="text-muted-foreground hover:text-foreground">
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} userId={person.user?.id} />
      <UserRolesDialog open={rolesOpen} onOpenChange={setRolesOpen} user={person.user} />

      <ConfirmDialog
        open={confirmToggleEmployee}
        onOpenChange={setConfirmToggleEmployee}
        title={employee?.status === "active" ? `Deactivate ${person.name}?` : `Reactivate ${person.name}?`}
        description={
          employee?.status === "active"
            ? "This does not delete the employee or any of their history (compensation, work sessions, payroll). They just stop appearing as an active employee."
            : "This makes the employee active again."
        }
        confirmLabel={employee?.status === "active" ? "Deactivate" : "Reactivate"}
        destructive={employee?.status === "active"}
        loading={updateEmployee.isPending}
        onConfirm={handleToggleEmployeeStatus}
      />

      <ConfirmDialog
        open={confirmToggleLogin}
        onOpenChange={setConfirmToggleLogin}
        title={person.user?.isActive ? `Deactivate ${person.name}'s login?` : `Reactivate ${person.name}'s login?`}
        description={person.user?.isActive ? "This stops them from logging in. Their account and roles stay as they are." : "This lets them log in again."}
        confirmLabel={person.user?.isActive ? "Deactivate" : "Reactivate"}
        destructive={person.user?.isActive}
        loading={updateUser.isPending}
        onConfirm={handleToggleLoginActive}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete ${person.name}?`}
        description="This permanently removes the person's record. This cannot be undone."
        confirmLabel="Delete"
        destructive
        loading={deleteEmployee.isPending || deleteLoginOnlyUser.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
