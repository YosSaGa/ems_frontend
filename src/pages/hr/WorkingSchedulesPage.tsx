import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { WorkingScheduleFormDialog } from "./_components/WorkingScheduleFormDialog.tsx";
import { useTeamMembers, useMyTeamMember } from "@/api/team-members.ts";
import { useWorkingSchedules, useCurrentWorkingSchedule } from "@/api/working-schedules.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";

// [Attendance-vs-schedule display + working-schedules scoping] Backend now
// scopes GET /working-schedules(/current) to the caller's own record unless
// they hold `attendance.update` -- same leak/fix shape as AttendancePage.tsx
// (Fix 1). Before this, the picker below listed every employee with no
// gate at all; a non-elevated caller picking anyone else now silently gets
// back an empty history instead of the real (leaked) data. Gated the same
// way AttendancePage.tsx's own picker already is, for the same reason: a
// confusing unexplained empty state otherwise.
export default function WorkingSchedulesPage() {
  const { hasPermission } = useCurrentUser();
  const canSeeAll = hasPermission("attendance.update");
  const { data: teamMembers } = useTeamMembers();
  const { me } = useMyTeamMember();
  const [pickedEmployeeId, setPickedEmployeeId] = useState<string>("");
  const employeeId = canSeeAll ? pickedEmployeeId : (me?.id ?? "");
  const { data: history, isLoading } = useWorkingSchedules(employeeId || undefined);
  const { data: current } = useCurrentWorkingSchedule(employeeId || undefined);
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title={canSeeAll ? "Working Schedules" : "My Working Schedule"}
        description="Working days/week and hours/day per employee -- the basis for Expected Hours, Overtime, and Absence in payroll. Append-only: a change is a new row, never an edit."
        actions={
          canSeeAll &&
          employeeId && (
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Record Change
            </Button>
          )
        }
      />

      {canSeeAll && (
        <div className="cirrus-filters flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">Employee</span>
          <div className="w-full max-w-sm">
            <Select value={pickedEmployeeId || undefined} onValueChange={setPickedEmployeeId}>
              <SelectTrigger className="w-full" aria-label="Choose an employee">
                <SelectValue placeholder="Choose an employee" />
              </SelectTrigger>
              <SelectContent>
                {(teamMembers ?? []).map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} — {m.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {employeeId && !isLoading && history && history.length > 0 && (
        <div className="cirrus-summary" aria-label="Working schedule summary">
          <div>
            <span>Working Days / Week</span>
            <strong>{current?.workingDaysPerWeek ?? history[0].workingDaysPerWeek}</strong>
          </div>
          <div>
            <span>Hours / Day</span>
            <strong className="cirrus-summary-accent">
              {Number(current?.hoursPerDay ?? history[0].hoursPerDay).toFixed(2)}h
            </strong>
          </div>
          <div>
            <span>Clock Times</span>
            <strong className="!text-xl sm:!text-2xl tabular-nums">
              {(current ?? history[0]).startTime && (current ?? history[0]).endTime
                ? `${(current ?? history[0]).startTime!.slice(0, 5)}–${(current ?? history[0]).endTime!.slice(0, 5)}`
                : "—"}
            </strong>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {employeeId && !isLoading && history && history.length > 0 && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Schedule History</h2>
                <p>Effective-dated working schedule versions.</p>
              </div>
              <span aria-live="polite">
                {history.length.toLocaleString()} {history.length === 1 ? "version" : "versions"}
              </span>
            </div>
          )}
          {!employeeId ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarDays />
                </EmptyMedia>
                <EmptyTitle>{canSeeAll ? "Choose an employee" : "No employee profile linked"}</EmptyTitle>
                <EmptyDescription>
                  {canSeeAll ? "Pick someone above to see their working-schedule history." : "This account has no linked employee record to show a schedule for."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : !history || history.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarDays />
                </EmptyMedia>
                <EmptyTitle>No working schedule on file</EmptyTitle>
                <EmptyDescription>Payroll calculation skips this employee until a schedule is recorded.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Effective From</TableHead>
                  <TableHead>Working Days / Week</TableHead>
                  <TableHead>Hours / Day</TableHead>
                  <TableHead>Clock Times</TableHead>
                  <TableHead>Monthly Expected Hours (approx.)</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium tabular-nums">
                      {s.effectiveDate}
                      {current?.id === s.id && <StatusBadge value="active" className="ml-2" />}
                    </TableCell>
                    <TableCell className="tabular-nums">{s.workingDaysPerWeek}</TableCell>
                    <TableCell className="tabular-nums font-semibold text-[#0b1e36]">{Number(s.hoursPerDay).toFixed(2)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground tabular-nums">{s.startTime && s.endTime ? `${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)}` : "—"}</TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">{((s.workingDaysPerWeek / 7) * 30.44 * Number(s.hoursPerDay)).toFixed(1)}h</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{s.notes ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {employeeId && <WorkingScheduleFormDialog open={formOpen} onOpenChange={setFormOpen} employeeId={employeeId} />}
    </div>
  );
}
