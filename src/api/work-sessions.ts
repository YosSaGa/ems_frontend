// Maps to /work-sessions -- hr.work_sessions, the real check-in/check-out
// ledger (DATABASE_V3.md §31), also the Technician Job Attendance log
// (DATABASE_V3.md §35): Job Check-in/Check-out with photo+GPS evidence, plus
// startedAt ("record when the technician starts the job -- immediately or
// later"). At most one open (checkOutAt === null) session per employee,
// enforced by a partial unique index on the backend.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type JobStatusOutcome = "in_progress" | "on_hold" | "completed" | "cancelled";

export type WorkSession = {
  id: string;
  teamMemberId: string;
  projectId: string | null;
  workOrderId: string | null;
  scheduledJobId: string | null;
  taskId: string | null;
  status: "active" | "completed" | "cancelled";
  checkInAt: string;
  startedAt: string | null;
  checkInSelfieStorageKey: string | null;
  checkInLatitude: string | null;
  checkInLongitude: string | null;
  checkInAccuracy: string | null;
  checkOutAt: string | null;
  checkOutSelfieStorageKey: string | null;
  checkOutLatitude: string | null;
  checkOutLongitude: string | null;
  checkOutAccuracy: string | null;
  // [Attendance/technician-report flow redesign] 'manual' (a real
  // technician-initiated checkout) or 'auto_adjusted' (the daily auto-close
  // job closed a forgotten session).
  checkoutType: "manual" | "auto_adjusted";
  // [v17 -- Multi-session Job Workflow] The job status selected AT THIS
  // checkout -- a per-session historical record, distinct from (and never
  // overwritten by) a later session's own checkout on the same Work
  // Order. Null for a Project/Task target, or a session that predates
  // this field.
  jobStatusAtCheckout: string | null;
  durationMinutes: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

export type GeoEvidence = {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  selfieStorageKey?: string;
};

export type CheckInInput = GeoEvidence & {
  teamMemberId: string;
  projectId?: string;
  workOrderId?: string;
  scheduledJobId?: string;
  taskId?: string;
  startNow?: boolean;
  notes?: string;
  createdBy: string;
};

export type CheckOutInput = GeoEvidence & {
  id: string;
  jobStatus?: JobStatusOutcome;
  notes?: string;
};

// [v17] workOrderId added -- needed to fetch a Work Order's COMPLETE
// session history (every technician who ever worked it), not just one
// technician's own sessions.
export type WorkSessionFilter = { teamMemberId?: string; status?: string; workOrderId?: string };

const WORK_SESSIONS_KEY = ["work-sessions"] as const;

function toQuery(filter?: WorkSessionFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.teamMemberId) params.set("teamMemberId", filter.teamMemberId);
  if (filter.status) params.set("status", filter.status);
  if (filter.workOrderId) params.set("workOrderId", filter.workOrderId);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function useWorkSessions(filter?: WorkSessionFilter) {
  return useQuery({
    queryKey: [...WORK_SESSIONS_KEY, filter],
    queryFn: () => apiClient.get<WorkSession[]>(`/work-sessions${toQuery(filter)}`),
  });
}

// [Technician Report auto-fill] fetches one session by id -- used to derive
// Start Time/End Time from the actual Job Check-in/Check-out timestamps
// whenever a report is linked to the session it documents.
export function useWorkSession(id: string | undefined) {
  return useQuery({
    queryKey: [...WORK_SESSIONS_KEY, id],
    queryFn: () => apiClient.get<WorkSession>(`/work-sessions/${id}`),
    enabled: !!id,
  });
}

// GET /work-sessions/active?teamMemberId=... -- polled by the Active Work
// Session widget. Response is wrapped ({ activeSession }) because a bare
// nullable body comes back as a zero-length response, not literal "null".
export function useActiveWorkSession(teamMemberId: string | undefined) {
  return useQuery({
    queryKey: [...WORK_SESSIONS_KEY, "active", teamMemberId],
    queryFn: () => apiClient.get<{ activeSession: WorkSession | null }>(`/work-sessions/active?teamMemberId=${teamMemberId}`),
    enabled: !!teamMemberId,
    select: (data) => data.activeSession,
  });
}

// [Attendance/technician-report flow redesign, Part 3] "Reports to write":
// completed sessions with no linked Technician Report yet, for the given
// technician (defaults to the caller's own on the backend if omitted, but
// this app's convention elsewhere always passes teamMemberId explicitly --
// see MyWorkPage.tsx).
export function usePendingReports(teamMemberId: string | undefined) {
  return useQuery({
    queryKey: [...WORK_SESSIONS_KEY, "pending-reports", teamMemberId],
    queryFn: () => apiClient.get<WorkSession[]>(`/work-sessions/pending-reports?teamMemberId=${teamMemberId}`),
    enabled: !!teamMemberId,
  });
}

export function useCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckInInput) => apiClient.post<WorkSession>("/work-sessions/check-in", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_SESSIONS_KEY }),
  });
}

export function useCheckOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...rest }: CheckOutInput) => apiClient.post<WorkSession>(`/work-sessions/${id}/check-out`, rest),
    // A checkout with jobStatus updates the target Work Order/Scheduled Job's
    // own status server-side (see work-sessions.service.ts checkOut) -- without
    // invalidating those query keys too, the Work Orders/Scheduled Jobs pages
    // (and any other screen reading them) would keep showing the pre-checkout
    // status until something unrelated happened to refetch them.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: WORK_SESSIONS_KEY }).then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: ["work-orders"] }),
          queryClient.invalidateQueries({ queryKey: ["scheduled-jobs"] }),
        ]),
      ),
  });
}

// POST /work-sessions/:id/start -- "record when the technician starts the
// job... allow recording immediately or later." This is the "later" path;
// "immediately" is CheckInInput.startNow instead.
export function useStartJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post<WorkSession>(`/work-sessions/${id}/start`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: WORK_SESSIONS_KEY }),
  });
}
