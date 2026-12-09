import { useMemo, useState } from "react";
import { CalendarClock, ShieldAlert, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { useTeamMembers } from "@/api/team-members.ts";
import { useAttendanceRecords, useClockEvents } from "@/api/attendance.ts";
import { useAllWorkingSchedules, type WorkingSchedule } from "@/api/working-schedules.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { formatTime } from "@/lib/datetime.ts";

// [Attendance-vs-schedule display + working-schedules scoping, Part 3]
// This app has no frontend Bangkok-day util (only the backend's
// bangkok-time.util.ts) -- mirrors its fixed +07:00-offset approach
// exactly (Thailand has no DST, so this is safe) rather than defaulting
// to UTC-today, which would reintroduce the exact inconsistency Fix 4
// closed server-side.
function bangkokToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Mirrors WorkingScheduleService.findAsOf()'s own resolution exactly:
// the row with the latest effectiveDate <= the target date. Done
// client-side here against the full schedule list (useAllWorkingSchedules)
// rather than one findAsOf call per employee -- see that hook's own
// comment for why this is the right call at this data volume.
function resolveScheduleAsOf(schedules: WorkingSchedule[], employeeId: string, date: string): WorkingSchedule | null {
  let best: WorkingSchedule | null = null;
  for (const s of schedules) {
    if (s.employeeId !== employeeId || s.effectiveDate > date) continue;
    if (!best || s.effectiveDate > best.effectiveDate) best = s;
  }
  return best;
}

function scheduleTimeLabel(schedule: WorkingSchedule | null): string {
  if (!schedule) return "—";
  if (schedule.startTime && schedule.endTime) return `${schedule.startTime.slice(0, 5)}–${schedule.endTime.slice(0, 5)}`;
  return `${Number(schedule.hoursPerDay).toFixed(2)}h/day`;
}

export default function AttendanceOverviewPage() {
  // [Same gate as AttendancePage.tsx's own picker] Real boundary is the
  // backend endpoints this page reads (all now scoped to attendance.update
  // for the "everyone" view, Part 1) -- this is a clear in-page permission
  // message for a non-elevated caller who reaches the route directly, not
  // a hidden nav entry (nav-config.ts's own `functional` flag never gates
  // by permission anywhere in this app, confirmed repeatedly) and not a
  // redirect (matching this app's existing convention of an in-page
  // message, e.g. TechnicianReportsPage.tsx's own "My Reports" framing
  // rather than blocking non-elevated callers from the route entirely).
  const { hasPermission } = useCurrentUser();
  const canSeeAll = hasPermission("attendance.update");

  const [date, setDate] = useState(bangkokToday());

  const { data: teamMembers, isLoading: loadingTeam } = useTeamMembers();
  const { data: records, isLoading: loadingRecords } = useAttendanceRecords();
  const { data: events, isLoading: loadingEvents } = useClockEvents();
  const { data: schedules, isLoading: loadingSchedules } = useAllWorkingSchedules();

  const isLoading = loadingTeam || loadingRecords || loadingEvents || loadingSchedules;

  const rows = useMemo(() => {
    if (!teamMembers) return [];
    return teamMembers.map((m) => {
      const record = records?.find((r) => r.employeeId === m.id && r.date === date) ?? null;
      // Events come back timestamp DESC (ClockAttendanceService.findAll) --
      // the FIRST clock_in chronologically is the LAST match in that
      // order, the LAST clock_out chronologically is the FIRST match.
      // Mirrors refreshDailyAttendanceRecord's own firstIn/lastOut pairing.
      const dayEventsDesc = (events ?? []).filter((e) => e.employeeId === m.id && e.timestamp.slice(0, 10) === date);
      const lastClockOut = dayEventsDesc.find((e) => e.clockType === "clock_out") ?? null;
      const clockInsDesc = dayEventsDesc.filter((e) => e.clockType === "clock_in");
      const firstClockIn = clockInsDesc.length ? clockInsDesc[clockInsDesc.length - 1] : null;

      const schedule = resolveScheduleAsOf(schedules ?? [], m.id, date);
      const lateMinutes = firstClockIn?.lateMinutes ? Number(firstClockIn.lateMinutes) : 0;
      const earlyDepartureMinutes = lastClockOut?.earlyDepartureMinutes ? Number(lastClockOut.earlyDepartureMinutes) : 0;
      // [Day-total OT, not per-event] Reads attendance_records.overtimeHours
      // -- the day-total figure Fix 2 corrected -- never a single event's
      // own overtimeMinutes, which stays a deliberately per-segment
      // historical value (see Fix 2's own comment on refreshDailyAttendanceRecord).
      const overtimeHours = record?.overtimeHours ? Number(record.overtimeHours) : 0;

      return {
        employeeId: m.id,
        name: m.name,
        role: m.role,
        checkInAt: record?.checkInAt ?? firstClockIn?.timestamp ?? null,
        checkOutAt: record?.checkOutAt ?? lastClockOut?.timestamp ?? null,
        lateMinutes,
        earlyDepartureMinutes,
        overtimeHours,
        schedule,
        hasActivity: !!record || dayEventsDesc.length > 0,
      };
    });
  }, [teamMembers, records, events, schedules, date]);

  const flagged = rows.filter((r) => r.lateMinutes > 0 || r.overtimeHours > 0);
  const rest = rows.filter((r) => !(r.lateMinutes > 0 || r.overtimeHours > 0));

  if (!canSeeAll) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
        <PageHeader title="Attendance Overview" description="Every employee's attendance for a selected day, at a glance." />
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShieldAlert />
            </EmptyMedia>
            <EmptyTitle>You don't have permission to view this</EmptyTitle>
            <EmptyDescription>This cross-employee overview requires elevated attendance access (Owner/Admin/Manager). See your own attendance under Attendance instead.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  const renderRow = (r: (typeof rows)[number]) => (
    <TableRow key={r.employeeId}>
      <TableCell className="font-medium">
        {r.name}
        <div className="text-xs text-muted-foreground font-normal">{r.role}</div>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">{formatTime(r.checkInAt)}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{formatTime(r.checkOutAt)}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{scheduleTimeLabel(r.schedule)}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{r.lateMinutes > 0 ? `${r.lateMinutes.toFixed(0)} min` : "—"}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{r.earlyDepartureMinutes > 0 ? `${r.earlyDepartureMinutes.toFixed(0)} min` : "—"}</TableCell>
      <TableCell className="text-xs text-muted-foreground">{r.overtimeHours > 0 ? `${r.overtimeHours.toFixed(2)}h` : "—"}</TableCell>
      <TableCell>{!r.hasActivity && <span className="text-xs text-muted-foreground italic">no activity</span>}</TableCell>
    </TableRow>
  );

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader title="Attendance Overview" description="Every employee's attendance for a selected day, standard schedule alongside actual, and who was late or worked overtime -- at a glance." />

      <div className="max-w-xs space-y-1.5">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarClock />
            </EmptyMedia>
            <EmptyTitle>No employees found</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-6">
          {/* [Presentation choice] A "late/OT today" section up top, ahead
              of everyone else, rather than a single sortable table --
              chosen because the task this is for ("who needs my attention
              today") is a triage question, and a section that only exists
              when there's something to see makes the flagged case visually
              impossible to miss, rather than relying on a viewer to notice
              and apply a sort themselves. */}
          {flagged.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <TriangleAlert className="w-4 h-4 text-destructive" />
                Late or overtime today ({flagged.length})
              </div>
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Check In</TableHead>
                        <TableHead>Check Out</TableHead>
                        <TableHead>Standard</TableHead>
                        <TableHead>Late</TableHead>
                        <TableHead>Early</TableHead>
                        <TableHead>Overtime</TableHead>
                        <TableHead />
                      </TableRow>
                    </TableHeader>
                    <TableBody>{flagged.map(renderRow)}</TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-sm font-semibold text-muted-foreground">Everyone else ({rest.length})</div>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Check In</TableHead>
                      <TableHead>Check Out</TableHead>
                      <TableHead>Standard</TableHead>
                      <TableHead>Late</TableHead>
                      <TableHead>Early</TableHead>
                      <TableHead>Overtime</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>{rest.map(renderRow)}</TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
