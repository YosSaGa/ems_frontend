
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

// [Companies -> core migration, claude_prompt.txt] Read-only -- no
// create/update/delete endpoints exist for companies ("no company
// management UI"), matching the backend exactly.
export type Company = {
  id: string;
  code: string;
  barcodeLetter: string | null;
  name: string;
  taxId: string | null;
  address: string | null;
  headOffice: string | null;
  tel: string | null;
  email: string | null;
  website: string | null;
  description: string | null;
  logoUrl: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CompanyBankAccount = {
  id: string;
  companyId: string;
  bankName: string;
  branch: string | null;
  bankAddress: string | null;
  accountName: string | null;
  accountNo: string | null;
  swift: string | null;
  accountType: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CompanyWithBankAccounts = Company & { bankAccounts: CompanyBankAccount[] };

const COMPANIES_KEY = ["companies"] as const;

export function useCompanies(activeOnly = false) {
  return useQuery({
    queryKey: [...COMPANIES_KEY, { activeOnly }],
    queryFn: () => apiClient.get<Company[]>(`/companies${activeOnly ? "?activeOnly=true" : ""}`),
  });
}

export function useCompany(id: string | undefined) {
  return useQuery({
    queryKey: [...COMPANIES_KEY, id],
    queryFn: () => apiClient.get<CompanyWithBankAccounts>(`/companies/${id}`),
    enabled: !!id,
  });
}
