import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { workTargetToFields, type WorkTargetValue } from "@/components/shared/WorkTargetPicker.tsx";
import { AssignedWorkPicker } from "./AssignedWorkPicker.tsx";
import { PhotoCaptureField } from "@/components/shared/PhotoCaptureField.tsx";
import { useCheckIn } from "@/api/work-sessions.ts";
import { getGeolocation } from "@/lib/geolocation.ts";
import { ApiError } from "@/api/client.ts";

// Preselect can come from an existing work_assignment ("check in to this
// assigned item with one click") or be left empty for an ad hoc check-in.
// This IS the Technician Job Attendance check-in (DATABASE_V3.md §35) --
// captures real browser GPS the same way Employee Attendance does
// (AttendanceClockCard); no photo-capture UI, for the same documented
// no-object-storage reason.
export function CheckInDialog({
  open,
  onOpenChange,
  teamMemberId,
  createdBy,
  preset,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamMemberId: string;
  createdBy: string;
  preset?: WorkTargetValue | null;
}) {
  const [target, setTarget] = useState<WorkTargetValue | null>(preset ?? null);
  const [notes, setNotes] = useState("");
  const [startNow, setStartNow] = useState(true);
  const [locating, setLocating] = useState(false);
  const [selfieStorageKey, setSelfieStorageKey] = useState<string | null>(null);
  const checkIn = useCheckIn();

  // This dialog stays mounted the whole time (MyWorkPage always renders it,
  // just toggling `open`), so re-sync to the latest preset every time it's
  // opened -- otherwise clicking "Check In" on a different assigned-work row
  // would keep showing whichever preset was current the first time this
  // dialog ever opened.
  useEffect(() => {
    if (open) setTarget(preset ?? null);
  }, [open, preset]);

  const handleSubmit = async () => {
    if (!target?.id) {
      toast.error("Pick what you're checking in to work on");
      return;
    }
    setLocating(true);
    const position = await getGeolocation();
    setLocating(false);
    try {
      await checkIn.mutateAsync({
        teamMemberId,
        ...workTargetToFields(target),
        latitude: position?.coords.latitude,
        longitude: position?.coords.longitude,
        accuracy: position?.coords.accuracy,
        selfieStorageKey: selfieStorageKey ?? undefined,
        startNow,
        notes: notes || undefined,
        createdBy,
      });
      toast.success("Checked in" + (position ? " (location recorded)" : ""));
      onOpenChange(false);
      setNotes("");
      setStartNow(true);
      setSelfieStorageKey(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to check in");
    }
  };

  const isPending = checkIn.isPending || locating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Job Check-In</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>What are you working on? *</Label>
            <AssignedWorkPicker teamMemberId={teamMemberId} value={target} onChange={setTarget} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={startNow} onCheckedChange={(v) => setStartNow(v === true)} />
            Start the job now (uncheck to record check-in only and start later)
          </label>
          <PhotoCaptureField employeeId={teamMemberId} category="job-checkin" storageKey={selfieStorageKey} onChange={setSelfieStorageKey} />
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            Your device location will be captured with this check-in, if available.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Checking in..." : "Check In"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
