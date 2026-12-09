import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useCreateCompensation, COMPENSATION_TYPES, PAYMENT_FREQUENCIES, type CompensationType, type PaymentFrequency } from "@/api/compensation.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// Always inserts a new row -- hr.compensation is append-only
// (DATABASE_V3.md §31). There is no "edit salary": a raise/change is a new
// row with a later effectiveDate, and historical payroll keeps using
// whatever was effective at the time.
export function CompensationFormDialog({ open, onOpenChange, employeeId }: { open: boolean; onOpenChange: (open: boolean) => void; employeeId: string }) {
  const { currentUserId } = useCurrentUser();
  const createCompensation = useCreateCompensation();

  const [compensationType, setCompensationType] = useState<CompensationType>("salary");
  const [baseSalary, setBaseSalary] = useState("");
  const [paymentFrequency, setPaymentFrequency] = useState<PaymentFrequency>("monthly");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [notes, setNotes] = useState("");

  const reset = () => {
    setCompensationType("salary");
    setBaseSalary("");
    setPaymentFrequency("monthly");
    setEffectiveDate("");
    setNotes("");
  };

  const handleSubmit = async () => {
    if (!baseSalary || !effectiveDate) {
      toast.error("Base salary and effective date are required");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar) -- createdBy is required.");
      return;
    }
    try {
      await createCompensation.mutateAsync({
        employeeId,
        compensationType,
        baseSalary: Number(baseSalary),
        paymentFrequency,
        effectiveDate,
        notes: notes || undefined,
        createdBy: currentUserId,
      });
      toast.success("Compensation recorded");
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to record compensation");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Compensation Change</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={compensationType} onValueChange={(v) => setCompensationType(v as CompensationType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPENSATION_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Frequency</Label>
              <Select value={paymentFrequency} onValueChange={(v) => setPaymentFrequency(v as PaymentFrequency)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_FREQUENCIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Base Salary *</Label>
            <Input type="number" min={0} step="0.01" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Effective Date *</Label>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. annual review, promotion" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createCompensation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createCompensation.isPending}>
            {createCompensation.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
