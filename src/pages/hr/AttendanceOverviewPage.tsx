import { useMemo, useState } from "react";
import { CalendarClock, Search, ShieldAlert, TriangleAlert, UserCheck, Users, UserX } from "lucide-react";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { UserAvatar } from "@/components/shared/UserAvatar.tsx";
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
  const [search, setSearch] = useState("");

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

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(q) || r.role.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const flagged = filteredRows.filter((r) => r.lateMinutes > 0 || r.overtimeHours > 0);
  const rest = filteredRows.filter((r) => !(r.lateMinutes > 0 || r.overtimeHours > 0));
  const activeCount = rows.filter((r) => r.hasActivity).length;
  const flaggedCount = rows.filter((r) => r.lateMinutes > 0 || r.overtimeHours > 0).length;
  const noActivityCount = rows.length - activeCount;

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
      <TableCell className="font-medium text-[#0b1e36]">
        <div className="flex items-center gap-2.5">
          <UserAvatar name={r.name} />
          <div>
            <div>{r.name}</div>
            <div className="text-xs text-muted-foreground font-normal">{r.role}</div>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{formatTime(r.checkInAt)}</TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{formatTime(r.checkOutAt)}</TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{scheduleTimeLabel(r.schedule)}</TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{r.lateMinutes > 0 ? `${r.lateMinutes.toFixed(0)} min` : "—"}</TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{r.earlyDepartureMinutes > 0 ? `${r.earlyDepartureMinutes.toFixed(0)} min` : "—"}</TableCell>
      <TableCell className="text-xs text-muted-foreground tabular-nums">{r.overtimeHours > 0 ? `${r.overtimeHours.toFixed(2)}h` : "—"}</TableCell>
      <TableCell>{!r.hasActivity && <span className="text-xs text-muted-foreground italic">no activity</span>}</TableCell>
    </TableRow>
  );

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader title="Attendance Overview" description="Every employee's attendance for a selected day, standard schedule alongside actual, and who was late or worked overtime -- at a glance." />

      {!isLoading && (
        <StatStrip columns={4}>
          <StatCard label="Total Employees" value={rows.length} icon={Users} />
          <StatCard label="Active Today" value={activeCount} icon={UserCheck} tone="turquoise" />
          <StatCard
            label="Late / Overtime"
            value={flaggedCount}
            icon={TriangleAlert}
            tone={flaggedCount > 0 ? "warning" : "default"}
          />
          <StatCard label="No Activity" value={noActivityCount} icon={UserX} />
        </StatStrip>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search employees"
            placeholder="Search employee name or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">Date</span>
          <Input type="date" aria-label="Attendance date" className="w-40" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <Card>
          <CardContent className="p-0">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>{search ? "No employees match" : "No employees found"}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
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
            <Card className="border-amber-300/80">
              <CardContent className="p-0">
                <div className="cirrus-list-heading">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700">
                      <TriangleAlert className="w-4 h-4" />
                    </span>
                    <div>
                      <h2>Late or overtime today</h2>
                      <p>Employees requiring attendance review for {date}.</p>
                    </div>
                  </div>
                  <span aria-live="polite">{flagged.length.toLocaleString()}</span>
                </div>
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
          )}

          <Card>
            <CardContent className="p-0">
              <div className="cirrus-list-heading">
                <div>
                  <h2>Everyone else</h2>
                  <p>Employees within standard schedule or with no clock activity.</p>
                </div>
                <span aria-live="polite">{rest.length.toLocaleString()}</span>
              </div>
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
      )}
    </div>
  );
}
