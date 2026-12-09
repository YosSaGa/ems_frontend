// Maps to /payroll-policy -- hr.payroll_policy_settings, the append-only,
// company-wide Social Security / Overtime configuration (DATABASE_V3.md
// §32). Every rate is nullable: unset means "not configured", and the
// payroll calculation engine skips that component (with a warning) rather
// than guessing a legal rate. A rate change is a new row with a later
// effectiveDate -- historical payroll keeps using whatever was effective
// when it was calculated.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type PayrollPolicySetting = {
  id: string;
  effectiveDate: string;
  socialSecurityEmployeeRate: string | null;
  socialSecurityEmployerRate: string | null;
  socialSecuritySalaryCap: string | null;
  socialSecurityEligibleEmploymentTypes: string[];
  overtimeRateMultiplier: string | null;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

export type CreatePayrollPolicySettingInput = {
  effectiveDate: string;
  socialSecurityEmployeeRate?: number;
  socialSecurityEmployerRate?: number;
  socialSecuritySalaryCap?: number;
  socialSecurityEligibleEmploymentTypes?: string[];
  overtimeRateMultiplier?: number;
  notes?: string;
  createdBy: string;
};

const PAYROLL_POLICY_KEY = ["payroll-policy"] as const;

export function usePayrollPolicyHistory() {
  return useQuery({
    queryKey: PAYROLL_POLICY_KEY,
    queryFn: () => apiClient.get<PayrollPolicySetting[]>("/payroll-policy"),
  });
}

// Wrapped ({ current }) for the same reason as /compensation/current -- a
// bare nullable body comes back as a zero-length response, not "null".
export function useCurrentPayrollPolicy(asOfDate?: string) {
  return useQuery({
    queryKey: [...PAYROLL_POLICY_KEY, "current", asOfDate],
    queryFn: () => apiClient.get<{ current: PayrollPolicySetting | null }>(`/payroll-policy/current${asOfDate ? `?asOfDate=${asOfDate}` : ""}`),
    select: (data) => data.current,
  });
}

export function useCreatePayrollPolicySetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayrollPolicySettingInput) => apiClient.post<PayrollPolicySetting>("/payroll-policy", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PAYROLL_POLICY_KEY }),
  });
}
