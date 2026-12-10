import { useState } from "react";
import { toast } from "sonner";
import { Clock4, LogIn, LogOut, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { PhotoCaptureField } from "@/components/shared/PhotoCaptureField.tsx";
import { useClockStatus, useClockIn, useClockOut } from "@/api/attendance.ts";
import { ApiError } from "@/api/client.ts";
import { getGeolocation } from "@/lib/geolocation.ts";
import { formatDateTime } from "@/lib/datetime.ts";
import { cn } from "@/lib/utils.ts";

// Captures real browser GPS (navigator.geolocation) when available, plus
// photo evidence via PhotoCaptureField (POST /storage/uploads -->
// hr.clock_attendance.selfie_storage_key).

// [Actor-trust fix] employeeName/createdBy props removed -- the backend now
// resolves both server-side from the authenticated caller and no longer
// accepts them on the wire at all (see CreateClockEventDto). employeeId
// stays: it's still used here for the read-only useClockStatus query and
// PhotoCaptureField's storage category, never sent on the actual
// check-in/out write.
export function AttendanceClockCard({
  employeeId,
  hasOpenWorkSession,
}: {
  employeeId: string;
  // [Clock Out vs open Work Session] "Disable or prevent Clock Out when
  // there is an active Job Work Session if the current system can
  // reliably determine this." MyWorkPage already resolves the caller's
  // own active Work Session (useActiveWorkSession) for its own Assigned
  // Work card -- passed straight through rather than re-fetching it here.
  // The backend remains the actual source of truth (ClockAttendanceService.
  // clockOut() rejects regardless); this is purely a UX convenience.
  hasOpenWorkSession?: boolean;
}) {
  const { data: status, isLoading } = useClockStatus(employeeId);
  const clockIn = useClockIn();
  const clockOut = useClockOut();
  const [locating, setLocating] = useState(false);
  const [selfieStorageKey, setSelfieStorageKey] = useState<string | null>(null);

  const handleClock = async (action: "in" | "out") => {
    setLocating(true);
    const position = await getGeolocation();
    setLocating(false);

    // [Actor-trust fix] employeeId/employeeName/createdBy no longer sent --
    // the backend resolves "which employee is this" from the authenticated
    // caller itself (ClockAttendanceController), never from the request
    // body. This component's own `employeeId`/`employeeName`/`createdBy`
    // props are still used above for useClockStatus/PhotoCaptureField
    // (read-only, non-authoritative), just not sent on the write anymore.
    const input = {
      latitude: position?.coords.latitude,
      longitude: position?.coords.longitude,
      accuracy: position?.coords.accuracy,
      selfieStorageKey: selfieStorageKey ?? undefined,
    };

    try {
      if (action === "in") {
        await clockIn.mutateAsync(input);
        toast.success("Checked in for attendance" + (position ? " (location recorded)" : ""));
      } else {
        const result = await clockOut.mutateAsync(input);
        // [Forgot-to-clock-out handling] A "Clock Out" press can resolve a
        // FORGOTTEN prior day instead of closing today -- the button shows
        // up whenever the last event is any open clock-in, even a stale
        // one from days ago (see useClockStatus/isCurrentlyClockedIn, an
        // any-day check). checkoutType tells the two apart; without a
        // distinct message here, the generic "Checked out" toast would
        // wrongly imply today is now closed, when today was never opened
        // in the first place.
        if (result.checkoutType === "auto_adjusted") {
          toast.success(
            `Your previous attendance (${new Date(result.timestamp).toLocaleDateString()}) was automatically closed at the standard end time -- you forgot to clock out that day. You are not clocked in today; please Clock In to start today's attendance.`,
          );
        } else {
          toast.success("Checked out for attendance" + (position ? " (location recorded)" : ""));
        }
      }
      setSelfieStorageKey(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : `Failed to clock ${action}`);
    }
  };

  const isPending = clockIn.isPending || clockOut.isPending || locating;

  return (
    <Card className={cn(status?.clockedIn && "border-l-4 border-l-[#0f766e]")}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
              <Clock4 className="w-4 h-4" />
            </span>
            <span>Attendance</span>
          </span>
          {!isLoading && (
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                status?.clockedIn
                  ? "bg-emerald-500/10 text-emerald-700"
                  : "bg-[#f1f5f9] text-[#475569]",
              )}
            >
              {status?.clockedIn ? "Clocked in" : "Not clocked in"}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-10 w-full rounded-lg" />
        ) : status?.clockedIn ? (
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="font-medium flex items-center gap-2">
                Clocked in
                {status.lastEvent?.lateMinutes && Number(status.lastEvent.lateMinutes) > 0 && <StatusBadge value="late" />}
              </div>
              <div className="text-sm text-muted-foreground flex items-center flex-wrap gap-2">
                <span>Since {formatDateTime(status.lastEvent?.timestamp)}</span>
                {status.lastEvent?.latitude && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sand text-sand-foreground px-2 py-0.5 text-xs font-medium">
                    <MapPin className="w-3 h-3" />
                    GPS recorded
                  </span>
                )}
              </div>
              {hasOpenWorkSession && (
                <div className="text-xs text-destructive mt-1">You must Check Out of your active job before you can Clock Out.</div>
              )}
            </div>
            <Button
              size="sm"
              onClick={() => handleClock("out")}
              disabled={isPending || hasOpenWorkSession}
              title={hasOpenWorkSession ? "Check out of your active Job Work Session first" : undefined}
              className="gap-2"
            >
              <LogOut className="w-4 h-4" />
              {isPending ? "Working..." : "Clock Out"}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between flex-wrap gap-3">
            <p className="text-muted-foreground text-sm">Not clocked in for attendance yet today.</p>
            <Button size="sm" onClick={() => handleClock("in")} disabled={isPending} className="gap-2">
              <LogIn className="w-4 h-4" />
              {isPending ? "Working..." : "Clock In"}
            </Button>
          </div>
        )}
        {!isLoading && (
          <PhotoCaptureField employeeId={employeeId} category="attendance" storageKey={selfieStorageKey} onChange={setSelfieStorageKey} />
        )}
      </CardContent>
    </Card>
  );
}
