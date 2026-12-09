// Maps to /crm/clients -- crm.clients has full CRUD in ems-backend.
// [Clients page] Previously read-only (used only to resolve a Project/
// Scheduled Job's clientId into a display name); now also backs the
// Clients list/create/edit page. The minimal field set here matches the
// v150 survey's own finding -- these 6 optional fields plus `name` are the
// only ones anything downstream (ems-frontend's own dropdowns,
// quotations.service.ts's detail query) actually reads; the other 15
// columns on crm.clients (status/pipelineStage/tags/assignedTo/dealValue/
// source/notes/website/industry/last_contact_date/next_follow_up_date) are
// deliberately omitted from this type and from the create/update inputs --
// not dropped from the schema, just out of scope for this minimal form.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type Client = {
  id: string;
  name: string;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  createdAt: string;
};

// createdBy is deliberately absent -- the backend now derives it from the
// authenticated user (@CurrentUser()), the same fix this task made for
// sales/quotations's own create() earlier; sending it is now a 400
// (forbidNonWhitelisted). Do not add it back here.
export type CreateClientInput = {
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
};

export type UpdateClientInput = Partial<CreateClientInput>;

const CLIENTS_KEY = ["clients"] as const;

export function useClients() {
  return useQuery({
    queryKey: CLIENTS_KEY,
    queryFn: () => apiClient.get<Client[]>("/crm/clients"),
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateClientInput) => apiClient.post<Client>("/crm/clients", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLIENTS_KEY }),
  });
}

export function useUpdateClient(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateClientInput) => apiClient.patch<Client>(`/crm/clients/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLIENTS_KEY }),
  });
}
