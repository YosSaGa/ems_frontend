// Maps to /inventory/units -- inventory.units (v62 inventory schema), the
// real unit-of-measure table. Not inventory.item_units (a per-serial-number
// tracking table for by_serial items -- an unrelated concept).
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type Unit = {
  id: string;
  name: string;
  abbreviation: string | null;
  isActive: boolean;
  createdAt: string;
};

export function useUnits() {
  return useQuery({
    queryKey: ["units"],
    queryFn: () => apiClient.get<Unit[]>("/inventory/units"),
  });
}
