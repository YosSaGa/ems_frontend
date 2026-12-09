import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useCreateWorkProgressUpdate } from "@/api/work-progress.ts";
import { ApiError } from "@/api/client.ts";
import type { WorkSession } from "@/api/work-sessions.ts";
import type { JobStatusOutcome } from "@/api/work-sessions.ts";

// Logs a progress update against whatever the active work session is
// pointing at -- work_progress_updates is its own append-only table
// (DATABASE_V3.md §31), separate from the session itself and from
// Technician Reports, so this never blocks on being a technician.
export function ProgressUpdateDialog({
  open,
  onOpenChange,
  teamMemberId,
  createdBy,
  activeSession,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamMemberId: string;
  createdBy: string;
  activeSession: WorkSession | null;
}) {
  const [progressPercent, setProgressPercent] = useState("");
  const [status, setStatus] = useState("");
  const [notes, setNotes] = useState("");
  const createUpdate = useCreateWorkProgressUpdate();
  // const JOB_STATUS_OPTIONS: { value: JobStatusOutcome; label: string }[] = [
  //   { value: "in_progress", label: "Still in progress (just pausing)" },
  //   { value: "on_hold", label: "On hold" },
  //   { value: "completed", label: "Completed" },
  //   { value: "cancelled", label: "Cancelled" },
  // ];
  const [jobStatus, setJobStatus] = useState<JobStatusOutcome | "">("on_hold");

  const handleSubmit = async () => {
    try {
      await createUpdate.mutateAsync({
        teamMemberId,
        projectId: activeSession?.projectId ?? undefined,
        workOrderId: activeSession?.workOrderId ?? undefined,
        scheduledJobId: activeSession?.scheduledJobId ?? undefined,
        taskId: activeSession?.taskId ?? undefined,
        progressPercent: progressPercent ? Number(progressPercent) : undefined,
        status: status || undefined,
        notes: notes || undefined,
        createdBy,
      });
      toast.success("Progress logged");
      onOpenChange(false);
      setProgressPercent("");
      setStatus("");
      setNotes("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to log progress");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Log Progress</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Progress %</Label>
            <Input type="number" min={0} max={100} value={progressPercent} onChange={(e) => setProgressPercent(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            {/* <Input value={status} onChange={(e) => setStatus(e.target.value)} placeholder="e.g. in_progress, blocked, waiting_for_parts" /> */}
            <Select value={jobStatus} onValueChange={(v) => setJobStatus(v as JobStatusOutcome)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="On hold" />
              </SelectTrigger>
              {/* <SelectContent>
                {JOB_STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent> */}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createUpdate.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createUpdate.isPending}>
            {createUpdate.isPending ? "Saving..." : "Log Progress"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
