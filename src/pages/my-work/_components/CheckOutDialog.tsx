import { useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { PhotoCaptureField } from "@/components/shared/PhotoCaptureField.tsx";
import { useCheckOut, type JobStatusOutcome, type WorkSession } from "@/api/work-sessions.ts";
import { getGeolocation } from "@/lib/geolocation.ts";
import { ApiError } from "@/api/client.ts";

const JOB_STATUS_OPTIONS: { value: JobStatusOutcome; label: string }[] = [
  { value: "in_progress", label: "Still in progress (just pausing)" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

// [DATABASE_V3.md §35] Job Check-out: photo+GPS evidence (GPS only -- see
// CheckInDialog for why no photo capture) plus, when the session's target
// is a Work Order or Scheduled Job, the job status to apply afterward
// ("update the job status after Job Check-out"). isJobTarget controls
// whether that selector renders at all -- a Project/Task target has no
// "job status" concept.
export function CheckOutDialog({
  open,
  onOpenChange,
  session,
  isJobTarget,
  onCheckedOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: WorkSession | null;
  isJobTarget: boolean;
  onCheckedOut: (session: WorkSession) => void;
}) {
  const [notes, setNotes] = useState("");
  // [Job Check-out default status] "The Work Order status selection should
  // default to on_hold... the technician can explicitly select another
  // valid status." Only meaningful when isJobTarget renders the selector
  // at all; harmless (and ignored by the backend/checkOut payload below)
  // otherwise.
  const [jobStatus, setJobStatus] = useState<JobStatusOutcome | "">("on_hold");
  const [locating, setLocating] = useState(false);
  const [selfieStorageKey, setSelfieStorageKey] = useState<string | null>(null);
  const checkOut = useCheckOut();

  const handleSubmit = async () => {
    if (!session) return;
    setLocating(true);
    const position = await getGeolocation();
    setLocating(false);
    try {
      const result = await checkOut.mutateAsync({
        id: session.id,
        latitude: position?.coords.latitude,
        longitude: position?.coords.longitude,
        accuracy: position?.coords.accuracy,
        selfieStorageKey: selfieStorageKey ?? undefined,
        jobStatus: isJobTarget && jobStatus ? jobStatus : undefined,
        notes: notes || undefined,
      });
      toast.success("Checked out" + (position ? " (location recorded)" : ""));
      onOpenChange(false);
      setNotes("");
      setJobStatus("on_hold");
      setSelfieStorageKey(null);
      onCheckedOut(result);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to check out");
    }
  };

  const isPending = checkOut.isPending || locating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Job Check-Out</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {isJobTarget && (
            <div className="space-y-1.5">
              <Label>Job status after this check-out</Label>
              <Select value={jobStatus} onValueChange={(v) => setJobStatus(v as JobStatusOutcome)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="On hold" />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {session && (
            <PhotoCaptureField
              employeeId={session.teamMemberId}
              category="job-checkout"
              storageKey={selfieStorageKey}
              onChange={setSelfieStorageKey}
            />
          )}
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            Your device location will be captured with this check-out, if available.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Checking out..." : "Check Out"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
