// Maps to /attendance (hr.attendance_records, the derived daily summary)
// and /attendance/clock (hr.clock_attendance, the immutable check-in/out
// event log -- DATABASE_V3.md §33). The event log is the real source of
// truth: every check-in/out is a photo/GPS-evidenced, append-only row with
// calculated late/early/OT figures; the daily summary is recomputed by
// ems-backend every time a new event comes in, never written directly.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type AttendanceStatus = "present" | "absent" | "late" | "half_day" | "on_leave" | "holiday";

export type AttendanceRecord = {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  hoursWorked: string | null;
  overtimeHours: string | null;
  leaveType: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type ClockType = "clock_in" | "clock_out";

export type ClockEvent = {
  id: string;
  employeeId: string;
  userId: string;
  employeeName: string;
  clockType: ClockType;
  timestamp: string;
  workingScheduleId: string | null;
  lateMinutes: string | null;
  earlyDepartureMinutes: string | null;
  overtimeMinutes: string | null;
  // [Forgot-to-clock-out handling] null on clock_in rows; on a clock_out
  // row, 'manual' (the employee actually pressed it at this timestamp) or
  // 'auto_adjusted' (the system closed a forgotten prior day's clock-in
  // automatically, at that day's standard end time -- this event's own
  // `timestamp` is that day's end time, NOT when this request was made).
  checkoutType: "manual" | "auto_adjusted" | null;
  selfieStorageKey: string | null;
  latitude: string | null;
  longitude: string | null;
  accuracy: string | null;
  biometricVerified: boolean;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

// [Actor-trust fix] employeeId/employeeName/createdBy removed -- the
// backend resolves all three server-side from the authenticated caller
// (ClockAttendanceController), never from this request body.
export type RecordClockEventInput = {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  selfieStorageKey?: string;
  notes?: string;
};

const ATTENDANCE_KEY = ["attendance"] as const;
const CLOCK_KEY = ["attendance", "clock"] as const;

export function useAttendanceRecords(employeeId?: string) {
  return useQuery({
    queryKey: [...ATTENDANCE_KEY, employeeId],
    queryFn: () => apiClient.get<AttendanceRecord[]>("/attendance"),
    select: (data) => (employeeId ? data.filter((r) => r.employeeId === employeeId) : data),
  });
}

export function useClockEvents(employeeId?: string) {
  return useQuery({
    queryKey: [...CLOCK_KEY, employeeId],
    queryFn: () => apiClient.get<ClockEvent[]>(`/attendance/clock${employeeId ? `?employeeId=${employeeId}` : ""}`),
  });
}

// Wrapped in an object -- see /work-sessions/active for why a bare nullable
// body breaks a frontend's `res.json()`.
export function useClockStatus(employeeId: string | undefined) {
  return useQuery({
    queryKey: [...CLOCK_KEY, "status", employeeId],
    queryFn: () => apiClient.get<{ clockedIn: boolean; lastEvent: ClockEvent | null }>(`/attendance/clock/status?employeeId=${employeeId}`),
    enabled: !!employeeId,
  });
}

function useInvalidateAttendance() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: CLOCK_KEY });
    queryClient.invalidateQueries({ queryKey: ATTENDANCE_KEY });
  };
}

export function useClockIn() {
  const invalidate = useInvalidateAttendance();
  return useMutation({
    mutationFn: (input: RecordClockEventInput) => apiClient.post<ClockEvent>("/attendance/clock/check-in", input),
    onSuccess: invalidate,
  });
}

export function useClockOut() {
  const invalidate = useInvalidateAttendance();
  return useMutation({
    mutationFn: (input: RecordClockEventInput) => apiClient.post<ClockEvent>("/attendance/clock/check-out", input),
    onSuccess: invalidate,
  });
}
