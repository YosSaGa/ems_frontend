import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useCreateLeaveRequest, LEAVE_TYPES, type LeaveType } from "@/api/leave.ts";
import { ApiError } from "@/api/client.ts";

// No payroll-treatment field here on purpose -- "the employee requesting
// leave must NOT decide whether the leave is paid or unpaid"
// (DATABASE_V3.md §32). `type` is just their own description of why;
// whether it actually reduces pay is a reviewer's decision made later.
export function RequestLeaveDialog({
  open,
  onOpenChange,
  employeeId,
  employeeName,
  createdBy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  employeeName: string;
  createdBy: string;
}) {
  const createLeave = useCreateLeaveRequest();

  const [type, setType] = useState<LeaveType>("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");

  const reset = () => {
    setType("annual");
    setStartDate("");
    setEndDate("");
    setDays("");
    setReason("");
  };

  const handleSubmit = async () => {
    if (!startDate || !endDate || !days) {
      toast.error("Start date, end date, and number of days are required");
      return;
    }
    try {
      await createLeave.mutateAsync({
        employeeId,
        employeeName,
        type,
        startDate,
        endDate,
        days: Number(days),
        reason: reason || undefined,
        createdBy,
      });
      toast.success("Leave request submitted -- awaiting review");
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to submit leave request");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request Leave</DialogTitle>
          <DialogDescription>Whether this ends up paid or unpaid is decided by your reviewer, not by the type you pick here.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Leave Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as LeaveType)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAVE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Start Date *</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End Date *</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Number of Days *</Label>
            <Input type="number" min={0.5} step="0.5" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Reason</Label>
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createLeave.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createLeave.isPending}>
            {createLeave.isPending ? "Submitting..." : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
