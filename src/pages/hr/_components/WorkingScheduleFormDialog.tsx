import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useCreateWorkingSchedule } from "@/api/working-schedules.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// Always inserts a new row -- hr.working_schedules is append-only
// (DATABASE_V3.md §32), same reasoning as compensation: a schedule change
// is a new row with a later effective date, and any payroll period already
// calculated under the old schedule keeps using it.
export function WorkingScheduleFormDialog({ open, onOpenChange, employeeId }: { open: boolean; onOpenChange: (open: boolean) => void; employeeId: string }) {
  const { currentUserId } = useCurrentUser();
  const createSchedule = useCreateWorkingSchedule();

  const [workingDaysPerWeek, setWorkingDaysPerWeek] = useState("5");
  const [hoursPerDay, setHoursPerDay] = useState("8");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [notes, setNotes] = useState("");

  const reset = () => {
    setWorkingDaysPerWeek("5");
    setHoursPerDay("8");
    setStartTime("");
    setEndTime("");
    setEffectiveDate("");
    setNotes("");
  };

  const handleSubmit = async () => {
    if (!workingDaysPerWeek || !hoursPerDay || !effectiveDate) {
      toast.error("Working days, hours per day, and effective date are required");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar) -- createdBy is required.");
      return;
    }
    try {
      await createSchedule.mutateAsync({
        employeeId,
        workingDaysPerWeek: Number(workingDaysPerWeek),
        hoursPerDay: Number(hoursPerDay),
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        effectiveDate,
        notes: notes || undefined,
        createdBy: currentUserId,
      });
      toast.success("Working schedule recorded");
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to record working schedule");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Working Schedule Change</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Working Days / Week *</Label>
              <Input type="number" min={1} max={7} value={workingDaysPerWeek} onChange={(e) => setWorkingDaysPerWeek(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Hours / Day *</Label>
              <Input type="number" min={0.5} max={24} step="0.5" value={hoursPerDay} onChange={(e) => setHoursPerDay(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Start Time</Label>
              {/* [Technician report simplification, B3] lang="en-GB" is a
                  real, low-risk 24-hour nudge for Chromium's native time
                  picker (en-GB conventionally uses 24h) -- not a guarantee:
                  Firefox ignores it and follows the OS setting regardless.
                  No standard HTML/CSS/JS can force this natively -- the
                  value format (HH:mm) is unaffected either way. */}
              <Input type="time" lang="en-GB" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End Time</Label>
              <Input type="time" lang="en-GB" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground -mt-2">Needed for the Attendance log to calculate late/early/overtime. Optional otherwise.</p>
          <div className="space-y-1.5">
            <Label>Effective Date *</Label>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. switched to part-time" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createSchedule.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createSchedule.isPending}>
            {createSchedule.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
