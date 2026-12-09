import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useCreateAdjustment, type PayrollRecord } from "@/api/payroll.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// A frozen (approved/paid) payroll_records row can never be edited --
// hr.guard_payroll_finalization() rejects it outright. The only legal way to
// correct it is a brand-new record with adjustsRecordId pointing back at the
// original (DATABASE_V3.md §31) -- this dialog is exactly that: a small
// bonus/deduction line explaining what changed and why, left as a permanent,
// auditable trail rather than silently rewriting history.
export function AdjustmentFormDialog({ open, onOpenChange, original }: { open: boolean; onOpenChange: (open: boolean) => void; original: PayrollRecord }) {
  const { currentUserId } = useCurrentUser();
  const createAdjustment = useCreateAdjustment();

  const [amount, setAmount] = useState("");
  const [isDeduction, setIsDeduction] = useState(false);
  const [notes, setNotes] = useState("");

  const handleSubmit = async () => {
    if (!amount || !notes) {
      toast.error("Amount and an explanation are required");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar) -- createdBy is required.");
      return;
    }
    const value = Number(amount);
    try {
      await createAdjustment.mutateAsync({
        employeeId: original.employeeId,
        employeeName: original.employeeName,
        payPeriodStart: original.payPeriodStart,
        payPeriodEnd: original.payPeriodEnd,
        payDate: original.payDate,
        payType: original.payType,
        basicPay: 0,
        bonus: isDeduction ? undefined : value,
        otherDeductions: isDeduction ? value : undefined,
        notes,
        payrollPeriodId: original.payrollPeriodId ?? undefined,
        adjustsRecordId: original.id,
        createdBy: currentUserId,
      });
      toast.success("Adjustment record created");
      onOpenChange(false);
      setAmount("");
      setNotes("");
      setIsDeduction(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create adjustment");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adjustment for {original.employeeName}</DialogTitle>
          <DialogDescription>
            This record is {original.status} and frozen. Create a new adjustment record instead of editing it -- it stays permanently linked to the
            original for audit purposes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Amount *</Label>
              <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Direction</Label>
              <div className="flex h-9 items-center gap-4 text-sm">
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={!isDeduction} onChange={() => setIsDeduction(false)} />
                  Add (bonus)
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="radio" checked={isDeduction} onChange={() => setIsDeduction(true)} />
                  Deduct
                </label>
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Explanation *</Label>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was missed/wrong and why this correction is being made" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createAdjustment.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createAdjustment.isPending}>
            {createAdjustment.isPending ? "Saving..." : "Create Adjustment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
