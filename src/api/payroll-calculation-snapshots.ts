// Maps to /payroll-calculation-snapshots -- hr.payroll_calculation_snapshots,
// the frozen calculation inputs behind one payroll record (DATABASE_V3.md
// §32): expected/actual/overtime hours, leave days, and the Social Security
// rate/base actually used. Read-only from the frontend -- written only by
// the payroll engine itself during calculate().
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type PayrollCalculationSnapshot = {
  id: string;
  payrollRecordId: string;
  workingScheduleId: string | null;
  policySettingsId: string | null;
  workingDaysPerWeekUsed: number | null;
  hoursPerDayUsed: string | null;
  workingDaysInPeriod: string;
  expectedHours: string;
  actualHours: string;
  overtimeHours: string;
  overtimeRateMultiplierUsed: string | null;
  paidLeaveDays: string;
  unpaidLeaveDays: string;
  absentDays: string;
  socialSecurityEligible: boolean;
  socialSecurityRateUsed: string | null;
  socialSecurityBaseUsed: string | null;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

// Wrapped ({ snapshot }) for the same reason as /compensation/current -- a
// bare nullable body comes back as a zero-length response, not "null".
export function usePayrollCalculationSnapshot(payrollRecordId: string | undefined) {
  return useQuery({
    queryKey: ["payroll-calculation-snapshots", payrollRecordId],
    queryFn: () =>
      apiClient.get<{ snapshot: PayrollCalculationSnapshot | null }>(`/payroll-calculation-snapshots?payrollRecordId=${payrollRecordId}`),
    enabled: !!payrollRecordId,
    select: (data) => data.snapshot,
  });
}
