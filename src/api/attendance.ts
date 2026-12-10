// Maps to /attendance (hr.attendance_records, the derived daily summary)
// and /attendance/clock (hr.clock_attendance, the immutable check-in/out
// event log -- DATABASE_V3.md §33). The event log is the real source of
// truth: every check-in/out is a photo/GPS-evidenced, append-only row with
// calculated late/early/OT figures; the daily summary is recomputed by
// ems-backend every time a new event comes in, never written directly.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiError } from "./client.ts";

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

const deviceScanRefreshOptions = {
  refetchInterval: (query: { state: { error: Error | null } }) =>
    query.state.error instanceof ApiError && [401, 403].includes(query.state.error.statusCode)
      ? (false as const)
      : 15_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
};

export type DeviceScan = {
  id: string;
  teamMemberId: string | null;
  scannedAt: string;
  workDate: string;
  windowCode: string | null;
  source: "app" | "fingerprint";
  counted: boolean;
  notCountedReason: string | null;
  lateMinutes: number | null;
  earlyLeaveMinutes: number | null;
};

type DeviceScansResponse = { data: DeviceScan[]; total: number; page: number; limit: number };

async function fetchDeviceScans(from: string, to: string, userId?: string): Promise<DeviceScan[]> {
  const scans: DeviceScan[] = [];
  const ids = new Set<string>();
  let page = 1;
  let total = 0;
  do {
    const params = new URLSearchParams({ from, to, page: String(page), limit: "200" });
    if (userId) params.set("teamMemberId", userId);
    const result = await apiClient.get<DeviceScansResponse>(`/device-scans?${params}`);
    if (
      !Array.isArray(result.data) ||
      !Number.isSafeInteger(result.total) ||
      result.total < 0 ||
      (result.data.length === 0 && scans.length < result.total)
    ) {
      throw new Error("Incomplete scan history response");
    }
    for (const scan of result.data) {
      if (ids.has(scan.id)) throw new Error("Scan history changed while loading; retry");
      ids.add(scan.id);
      scans.push(scan);
    }
    total = result.total;
    page += 1;
  } while (scans.length < total);
  return scans;
}

export function useDeviceScans(userId: string, from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: ["device-scans", userId, from, to],
    queryFn: () => fetchDeviceScans(from, to, userId),
    enabled: enabled && !!userId && !!from && !!to,
    ...deviceScanRefreshOptions,
  });
}

export function useDailyDeviceScans(date: string, enabled: boolean) {
  return useQuery({
    queryKey: ["device-scans", "daily-overview", date],
    enabled: enabled && !!date,
    queryFn: () => fetchDeviceScans(date, date),
    ...deviceScanRefreshOptions,
  });
}
