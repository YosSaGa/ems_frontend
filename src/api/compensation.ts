// Maps to /compensation -- hr.compensation, the append-only salary history
// (DATABASE_V3.md §31). No end_date column: the row "current" as of any
// date is the one with the latest effectiveDate <= that date, resolved by
// GET /compensation/current on the backend.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export const COMPENSATION_TYPES = ["salary", "hourly", "contractor", "commission"] as const;
export type CompensationType = (typeof COMPENSATION_TYPES)[number];

export const PAYMENT_FREQUENCIES = ["monthly", "biweekly", "weekly", "hourly"] as const;
export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export type Compensation = {
  id: string;
  employeeId: string;
  compensationType: CompensationType;
  baseSalary: string;
  paymentFrequency: PaymentFrequency;
  effectiveDate: string;
  notes: string | null;
  createdAt: string;
  createdBy: string;
};

export type CreateCompensationInput = {
  employeeId: string;
  compensationType: CompensationType;
  baseSalary: number;
  paymentFrequency?: PaymentFrequency;
  effectiveDate: string;
  notes?: string;
  createdBy: string;
};

const COMPENSATION_KEY = ["compensation"] as const;

export function useCompensationHistory(employeeId: string | undefined) {
  return useQuery({
    queryKey: [...COMPENSATION_KEY, employeeId],
    queryFn: () => apiClient.get<Compensation[]>(`/compensation?employeeId=${employeeId}`),
    enabled: !!employeeId,
  });
}

// Wrapped ({ current }) for the same reason as /work-sessions/active -- a
// bare nullable body comes back as a zero-length response, not "null".
export function useCurrentCompensation(employeeId: string | undefined, asOfDate?: string) {
  return useQuery({
    queryKey: [...COMPENSATION_KEY, "current", employeeId, asOfDate],
    queryFn: () =>
      apiClient.get<{ current: Compensation | null }>(
        `/compensation/current?employeeId=${employeeId}${asOfDate ? `&asOfDate=${asOfDate}` : ""}`,
      ),
    enabled: !!employeeId,
    select: (data) => data.current,
  });
}

export function useCreateCompensation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCompensationInput) => apiClient.post<Compensation>("/compensation", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPENSATION_KEY }),
  });
}
