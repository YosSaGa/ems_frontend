// Maps to /inventory/brands -- inventory.brands. Read-only: just enough to
// resolve/pick a brand for inventory.items.brand_id, now required at the
// application layer for new items (merge step 1). No brand CRUD UI is in
// scope.
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type Brand = {
  id: string;
  name: string;
  abbreviation: string;
};

export function useBrands() {
  return useQuery({
    queryKey: ["brands"],
    queryFn: () => apiClient.get<Brand[]>("/inventory/brands"),
  });
}
