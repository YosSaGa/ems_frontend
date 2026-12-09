import { Fragment, useState } from "react";
import { CalendarClock, ChevronDown, ChevronRight, MapPin, Camera } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { useTeamMembers, useMyTeamMember } from "@/api/team-members.ts";
import { useAttendanceRecords, useClockEvents } from "@/api/attendance.ts";
import { useCurrentWorkingSchedule } from "@/api/working-schedules.ts";
import { photoUrl } from "@/api/storage.ts";
import { formatTime } from "@/lib/datetime.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";

// [Attendance-vs-schedule display] `startTime`/`endTime` are nullable on
// hr.working_schedules (§33 -- a schedule without them still works for
// payroll's expected-hours ratio, confirmed reading working-schedules.ts's
// own type) -- falls back to hoursPerDay alone rather than hiding the
// standard-schedule context entirely when clock times were never recorded.
function standardScheduleLabel(schedule: { startTime: string | null; endTime: string | null; hoursPerDay: string } | null | undefined): string | null {
  if (schedule === undefined) return null; // still loading -- say nothing rather than flash "no schedule"
  if (schedule === null) return "No standard schedule on file for this date.";
  if (schedule.startTime && schedule.endTime) {
    return `Standard schedule: ${schedule.startTime.slice(0, 5)}–${schedule.endTime.slice(0, 5)} (${Number(schedule.hoursPerDay).toFixed(2)}h/day)`;
  }
  return `Standard schedule: ${Number(schedule.hoursPerDay).toFixed(2)}h/day (no clock times on file)`;
}

function ClockEventsForDay({ employeeId, date }: { employeeId: string; date: string }) {
  const { data: events, isLoading } = useClockEvents(employeeId);
  // [Attendance-vs-schedule display] Resolves the SAME schedule row the
  // backend's own OT/late/early calculation used for this employee/date --
  // findAsOf(employeeId, date), already wired via this exact hook. Additive
  // only: the derived lateMinutes/earlyDepartureMinutes/overtimeMinutes
  // spans below are untouched, this just adds the raw standard time they
  // were computed against alongside them.
  const { data: schedule } = useCurrentWorkingSchedule(employeeId, date);
  const dayEvents = (events ?? []).filter((e) => e.timestamp.slice(0, 10) === date);

  if (isLoading) return <Skeleton className="h-8 w-full rounded-lg" />;
  if (dayEvents.length === 0) return <p className="text-xs text-muted-foreground">No clock events found for this day.</p>;

  const scheduleLabel = standardScheduleLabel(schedule);

  return (
    <div className="space-y-1.5">
      {scheduleLabel && <p className="text-xs text-muted-foreground italic">{scheduleLabel}</p>}
      {dayEvents.map((e) => {
        const standardTime = e.clockType === "clock_in" ? schedule?.startTime : schedule?.endTime;
        return (
        <div key={e.id} className="flex items-center justify-between text-xs rounded-lg border px-3 py-2">
          <div className="flex items-center gap-2">
            <StatusBadge value={e.clockType} />
            {/* [Forgot-to-clock-out handling] "Mark the checkout as
                automatic/adjusted so HR can distinguish it from a real
                manual checkout" -- this is that distinction, visible on
                the exact per-event drill-down HR already uses. */}
            {e.checkoutType === "auto_adjusted" && (
              <span title="Employee did not clock out this day; the system closed it automatically at the standard end time.">
                <StatusBadge value="auto_adjusted" />
              </span>
            )}
            <span>{formatTime(e.timestamp)}</span>
            {standardTime && <span className="text-muted-foreground">(standard {standardTime.slice(0, 5)})</span>}
            {e.latitude && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <MapPin className="w-3 h-3" />
                {Number(e.latitude).toFixed(4)}, {Number(e.longitude).toFixed(4)} (±{Number(e.accuracy).toFixed(0)}m)
              </span>
            )}
            {photoUrl(e.selfieStorageKey) ? (
              <a href={photoUrl(e.selfieStorageKey)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5">
                <img src={photoUrl(e.selfieStorageKey)!} alt="Clock evidence" className="h-6 w-6 rounded object-cover border" />
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Camera className="w-3 h-3" />
                  photo on file
                </span>
              </a>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            {e.lateMinutes && Number(e.lateMinutes) > 0 && <span>{Number(e.lateMinutes).toFixed(0)} min late</span>}
            {e.earlyDepartureMinutes && Number(e.earlyDepartureMinutes) > 0 && <span>{Number(e.earlyDepartureMinutes).toFixed(0)} min early</span>}
            {e.overtimeMinutes && Number(e.overtimeMinutes) > 0 && <span>{Number(e.overtimeMinutes).toFixed(0)} min OT</span>}
          </div>
        </div>
        );
      })}
    </div>
  );
}

export default function AttendancePage() {
  // [Fix check-in/check-out audit findings] The backend now scopes
  // GET /attendance and GET /attendance/clock to the caller's own record
  // unless they hold `attendance.update` (see AttendanceRecordController's
  // own comment) -- a non-elevated viewer picking someone ELSE from this
  // page's dropdown would silently get back an empty result (correctly
  // scoped server-side, but a confusing empty state with no explanation).
  // Rather than let that happen, the picker itself is gated: shown only to
  // a caller who can actually see cross-employee data; everyone else sees
  // their own attendance directly, framed as "My Attendance," the same
  // "Reports"/"My Reports" pattern TechnicianReportsPage.tsx already uses.
  const { hasPermission } = useCurrentUser();
  const canSeeAll = hasPermission("attendance.update");
  const { data: teamMembers } = useTeamMembers();
  const { me } = useMyTeamMember();
  const [pickedEmployeeId, setPickedEmployeeId] = useState<string>("");
  const employeeId = canSeeAll ? pickedEmployeeId : (me?.id ?? "");
  const { data: records, isLoading } = useAttendanceRecords(employeeId || undefined);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={canSeeAll ? "Attendance" : "My Attendance"}
        description="Daily summaries derived from the immutable check-in/check-out log -- expand a day to see the underlying events, GPS, and photo evidence."
      />

      {canSeeAll && (
        <div className="max-w-sm space-y-1.5">
          <Select value={pickedEmployeeId || undefined} onValueChange={setPickedEmployeeId}>
            <SelectTrigger className="w-full">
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
      )}

      <Card>
        <CardContent className="p-0">
          {!employeeId ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>{canSeeAll ? "Choose an employee" : "No employee profile linked"}</EmptyTitle>
                <EmptyDescription>
                  {canSeeAll ? "Pick someone above to see their attendance history." : "This account has no linked employee record to show attendance for."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : !records || records.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>No attendance recorded</EmptyTitle>
                <EmptyDescription>This employee hasn't clocked in yet.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Overtime</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records
                  .slice()
                  .sort((a, b) => (a.date < b.date ? 1 : -1))
                  .map((r) => (
                    <Fragment key={r.id}>
                      <TableRow className="cursor-pointer" onClick={() => setExpandedDate(expandedDate === r.date ? null : r.date)}>
                        <TableCell>{expandedDate === r.date ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}</TableCell>
                        <TableCell className="font-medium">{r.date}</TableCell>
                        <TableCell>
                          <StatusBadge value={r.status} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatTime(r.checkInAt)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatTime(r.checkOutAt)}</TableCell>
                        <TableCell>{r.hoursWorked ? Number(r.hoursWorked).toFixed(2) : "—"}</TableCell>
                        <TableCell>{r.overtimeHours && Number(r.overtimeHours) > 0 ? Number(r.overtimeHours).toFixed(2) : "—"}</TableCell>
                      </TableRow>
                      {expandedDate === r.date && (
                        <TableRow>
                          <TableCell />
                          <TableCell colSpan={6} className="bg-muted/30">
                            <div className="py-3">
                              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Clock Events</div>
                              <ClockEventsForDay employeeId={employeeId} date={r.date} />
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
