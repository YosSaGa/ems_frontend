// Maps to /inventory/item-categories -- inventory.item_categories (v62
// inventory schema). Read-only: just enough to resolve/pick a category name
// for an item; no category CRUD UI is in scope.
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type ItemCategory = {
  id: string;
  name: string;
  parentId: string | null;
  description: string | null;
  createdAt: string;
};

export function useItemCategories() {
  return useQuery({
    queryKey: ["item-categories"],
    queryFn: () => apiClient.get<ItemCategory[]>("/inventory/item-categories"),
  });
}
