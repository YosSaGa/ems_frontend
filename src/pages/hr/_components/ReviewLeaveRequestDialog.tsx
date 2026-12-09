import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useApproveLeaveRequest, useRejectLeaveRequest, type LeaveRequest, type LeavePayrollTreatment } from "@/api/leave.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// The only place payrollTreatment is ever chosen -- by the reviewer, never
// the requesting employee (DATABASE_V3.md §32). The employee's own `type`
// (shown for context) is a hint, not a decision.
export function ReviewLeaveRequestDialog({ open, onOpenChange, request }: { open: boolean; onOpenChange: (open: boolean) => void; request: LeaveRequest }) {
  const { currentUserId } = useCurrentUser();
  const approve = useApproveLeaveRequest();
  const reject = useRejectLeaveRequest();

  const [payrollTreatment, setPayrollTreatment] = useState<LeavePayrollTreatment>(request.type === "unpaid" ? "unpaid" : "paid");
  const [reviewNote, setReviewNote] = useState("");

  const handleApprove = async () => {
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar).");
      return;
    }
    try {
      await approve.mutateAsync({ id: request.id, payrollTreatment, reviewNote: reviewNote || undefined, reviewedBy: currentUserId });
      toast.success("Leave request approved");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to approve");
    }
  };

  const handleReject = async () => {
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar).");
      return;
    }
    try {
      await reject.mutateAsync({ id: request.id, reviewNote: reviewNote || undefined, reviewedBy: currentUserId });
      toast.success("Leave request rejected");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to reject");
    }
  };

  const isPending = approve.isPending || reject.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Review Leave Request</DialogTitle>
          <DialogDescription>
            {request.employeeName} requested {request.days} day(s) of <span className="font-medium">{request.type}</span> leave (
            {request.startDate} to {request.endDate}). {request.reason && `Reason: ${request.reason}`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Payroll Treatment (your decision, not theirs) *</Label>
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={payrollTreatment === "paid"} onChange={() => setPayrollTreatment("paid")} />
                Paid (no salary impact)
              </label>
              <label className="flex items-center gap-1.5">
                <input type="radio" checked={payrollTreatment === "unpaid"} onChange={() => setPayrollTreatment("unpaid")} />
                Unpaid (deducted from pay)
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Review Note</Label>
            <Textarea rows={2} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="button" variant="outline" onClick={handleReject} disabled={isPending} className="text-destructive hover:text-destructive">
            {reject.isPending ? "Rejecting..." : "Reject"}
          </Button>
          <Button onClick={handleApprove} disabled={isPending}>
            {approve.isPending ? "Approving..." : "Approve"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
