import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { useCreatePayrollPolicySetting } from "@/api/payroll-policy.ts";
import { EMPLOYMENT_TYPES } from "@/api/team-members.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// Always inserts a new row -- hr.payroll_policy_settings is append-only
// (DATABASE_V3.md §32). Every rate is optional on purpose: leaving one
// blank keeps that component excluded from calculation (with a warning)
// rather than the UI forcing a guessed value.
export function PayrollPolicyFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { currentUserId } = useCurrentUser();
  const createPolicy = useCreatePayrollPolicySetting();

  const [effectiveDate, setEffectiveDate] = useState("");
  const [ssoEmployeeRate, setSsoEmployeeRate] = useState("");
  const [ssoEmployerRate, setSsoEmployerRate] = useState("");
  const [ssoCap, setSsoCap] = useState("");
  const [eligibleTypes, setEligibleTypes] = useState<string[]>(["full_time"]);
  const [otMultiplier, setOtMultiplier] = useState("");
  const [notes, setNotes] = useState("");

  const toggleType = (t: string) => {
    setEligibleTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleSubmit = async () => {
    if (!effectiveDate) {
      toast.error("Effective date is required");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar) -- createdBy is required.");
      return;
    }
    try {
      await createPolicy.mutateAsync({
        effectiveDate,
        socialSecurityEmployeeRate: ssoEmployeeRate ? Number(ssoEmployeeRate) : undefined,
        socialSecurityEmployerRate: ssoEmployerRate ? Number(ssoEmployerRate) : undefined,
        socialSecuritySalaryCap: ssoCap ? Number(ssoCap) : undefined,
        socialSecurityEligibleEmploymentTypes: eligibleTypes.length ? eligibleTypes : undefined,
        overtimeRateMultiplier: otMultiplier ? Number(otMultiplier) : undefined,
        notes: notes || undefined,
        createdBy: currentUserId,
      });
      toast.success("Payroll policy recorded");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to record payroll policy");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New Payroll Policy Version</DialogTitle>
          <DialogDescription>
            Rates left blank stay unconfigured -- the payroll engine will skip that component and warn instead of guessing.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Effective Date *</Label>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </div>

          <div className="rounded-lg border p-3 space-y-3">
            <div className="text-sm font-medium">Social Security (สปส.)</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Employee Rate (0-1)</Label>
                <Input type="number" min={0} max={1} step="0.0001" placeholder="e.g. 0.05" value={ssoEmployeeRate} onChange={(e) => setSsoEmployeeRate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Employer Rate (0-1)</Label>
                <Input type="number" min={0} max={1} step="0.0001" placeholder="e.g. 0.05" value={ssoEmployerRate} onChange={(e) => setSsoEmployerRate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Salary Cap (wage ceiling SSO is computed against)</Label>
              <Input type="number" min={0} step="0.01" placeholder="e.g. 15000" value={ssoCap} onChange={(e) => setSsoCap(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Eligible Employment Types</Label>
              <div className="flex flex-wrap gap-3 text-sm">
                {EMPLOYMENT_TYPES.map((t) => (
                  <label key={t} className="flex items-center gap-1.5">
                    <input type="checkbox" checked={eligibleTypes.includes(t)} onChange={() => toggleType(t)} />
                    {t.replace(/_/g, " ")}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg border p-3 space-y-3">
            <div className="text-sm font-medium">Overtime</div>
            <div className="space-y-1.5">
              <Label>Rate Multiplier</Label>
              <Input type="number" min={0.01} step="0.1" placeholder="e.g. 1.5" value={otMultiplier} onChange={(e) => setOtMultiplier(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. confirmed with legal counsel on..." />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createPolicy.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createPolicy.isPending}>
            {createPolicy.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
