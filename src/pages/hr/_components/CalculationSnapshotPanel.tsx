import { usePayrollCalculationSnapshot } from "@/api/payroll-calculation-snapshots.ts";

// Read-only view of hr.payroll_calculation_snapshots -- the frozen inputs
// behind this record's numbers (DATABASE_V3.md §32), so an Accountant can
// see exactly why the hours/leave/SSO amounts came out the way they did,
// even if the underlying schedule/policy/leave has since changed.
export function CalculationSnapshotPanel({ payrollRecordId }: { payrollRecordId: string }) {
  const { data: snapshot, isLoading } = usePayrollCalculationSnapshot(payrollRecordId);

  if (isLoading) return <p className="text-xs text-muted-foreground">Loading calculation breakdown...</p>;
  if (!snapshot) return <p className="text-xs text-muted-foreground">No calculation snapshot -- this record predates the Phase 2 engine or hasn't been recalculated yet.</p>;

  const Item = ({ label, value }: { label: string; value: string }) => (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
      <Item label="Schedule Used" value={`${snapshot.workingDaysPerWeekUsed ?? "—"}d/wk × ${snapshot.hoursPerDayUsed ?? "—"}h`} />
      <Item label="Working Days in Period" value={Number(snapshot.workingDaysInPeriod).toFixed(2)} />
      <Item label="Expected Hours" value={`${Number(snapshot.expectedHours).toFixed(2)}h`} />
      <Item label="Actual Hours" value={`${Number(snapshot.actualHours).toFixed(2)}h`} />
      <Item
        label="Overtime Hours"
        value={`${Number(snapshot.overtimeHours).toFixed(2)}h${snapshot.overtimeRateMultiplierUsed ? ` @ ${Number(snapshot.overtimeRateMultiplierUsed)}x` : " (rate not configured)"}`}
      />
      <Item label="Paid Leave Days" value={Number(snapshot.paidLeaveDays).toFixed(2)} />
      <Item label="Unpaid Leave Days" value={Number(snapshot.unpaidLeaveDays).toFixed(2)} />
      <Item label="Absent Days (est.)" value={Number(snapshot.absentDays).toFixed(2)} />
      <Item
        label="Social Security"
        value={
          snapshot.socialSecurityEligible
            ? snapshot.socialSecurityRateUsed
              ? `${(Number(snapshot.socialSecurityRateUsed) * 100).toFixed(2)}% of ${Number(snapshot.socialSecurityBaseUsed).toLocaleString()}`
              : "Eligible, rate not configured"
            : "Not eligible"
        }
      />
    </div>
  );
}
