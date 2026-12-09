// Maps to /working-schedules -- hr.working_schedules, the append-only
// schedule history behind Monthly Expected Hours (DATABASE_V3.md §32). A
// schedule change is always a new row with a later effectiveDate, never an
// edit -- so a payroll period already calculated under an old schedule
// never silently changes when the schedule is updated later.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type WorkingSchedule = {
  id: string;
  employeeId: string;
  workingDaysPerWeek: number;
  hoursPerDay: string;
  // [§33] Nullable -- needed for the Attendance log's late/early/OT
  // calculation; a schedule without them still works for payroll's
  // expected-hours ratio.
  startTime: string | null;
  endTime: string | null;
  effectiveDate: string;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

export type CreateWorkingScheduleInput = {
  employeeId: string;
  workingDaysPerWeek: number;
  hoursPerDay: number;
  startTime?: string;
  endTime?: string;
  effectiveDate: string;
  notes?: string;
  createdBy: string;
};

const WORKING_SCHEDULES_KEY = ["working-schedules"] as const;

export function useWorkingSchedules(employeeId: string | undefined) {
  return useQuery({
    queryKey: [...WORKING_SCHEDULES_KEY, employeeId],
    queryFn: () => apiClient.get<WorkingSchedule[]>(`/working-schedules?employeeId=${employeeId}`),
    enabled: !!employeeId,
  });
}

// [Attendance-vs-schedule display + working-schedules scoping, Part 3] No
// `employeeId` -- always enabled, always the full history. Only meaningful
// for a caller holding `attendance.update` (server-scoped to "own record
// only" otherwise, same as every other elevated-view endpoint in this
// app); used by AttendanceOverviewPage to resolve each employee's
// effective schedule for a given day client-side (19 real employees, 27
// schedule rows total at last count -- one list call plus client-side
// date resolution comfortably beats N sequential findAsOf round-trips at
// this scale, see that page's own comment for the full reasoning).
export function useAllWorkingSchedules() {
  return useQuery({
    queryKey: [...WORKING_SCHEDULES_KEY, "all"],
    queryFn: () => apiClient.get<WorkingSchedule[]>("/working-schedules"),
  });
}

// Wrapped ({ current }) for the same reason as /compensation/current -- a
// bare nullable body comes back as a zero-length response, not "null".
export function useCurrentWorkingSchedule(employeeId: string | undefined, asOfDate?: string) {
  return useQuery({
    queryKey: [...WORKING_SCHEDULES_KEY, "current", employeeId, asOfDate],
    queryFn: () =>
      apiClient.get<{ current: WorkingSchedule | null }>(
        `/working-schedules/current?employeeId=${employeeId}${asOfDate ? `&asOfDate=${asOfDate}` : ""}`,
      ),
    enabled: !!employeeId,
    select: (data) => data.current,
  });
}

export function useCreateWorkingSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkingScheduleInput) => apiClient.post<WorkingSchedule>("/working-schedules", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORKING_SCHEDULES_KEY }),
  });
}
