// Maps to /inventory/items -- inventory.items (v62 inventory schema).
//
// [v62 -- /inventory root-cause fix] This used to map to an older schema
// (flat `category`/`unit` text columns, `quantityOnHand` directly on
// inventory.items) that no longer exists in the live database -- every
// request 500'd. The current schema replaced `category`/`unit` with real
// FKs (category_id/unit_id) and moved QOH to inventory.stock_balances
// (per item, per warehouse) entirely. See PROGRESS_LOG.md v61/v62 for the
// full investigation. quantityOnHand/quantityReserved/quantityAvailable
// below are read-only, server-computed aggregates -- NEVER sent in a
// create/update payload, and never will be (see CreateItemInput below,
// which has no such field).
//
// [Merge step 1] companyId/brandId are now required on create -- the
// backend entity was missing brand/brandId/equivalentGroupId entirely and
// never set companyId, so every real create attempt 500'd on the DB's own
// NOT NULL constraint. See PROGRESS_LOG.md "Fix items/suppliers entity
// drift -- merge step 1".
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

// Numeric Postgres columns stay `string` end-to-end -- only Number()'d at
// the point of display/calculation, never cast globally.
export type InventoryItem = {
  id: string;
  partName: string;
  partNo: string | null;
  itemType: string;
  barcode: string | null;
  unitCost: string;
  unitSellPrice: string;
  taxRate: string | null;
  reorderPoint: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  companyId: string;
  categoryId: string | null;
  // Resolved display name for categoryId, joined server-side -- null if the
  // item has no category or the category itself is now-nonexistent.
  categoryName: string | null;
  unitId: string;
  // Resolved unit label server-side derives for display: unitAbbreviation
  // if set, otherwise unitName. Prefer unitAbbreviation/unitName directly
  // when you need one specifically.
  unit: string;
  unitName: string | null;
  unitAbbreviation: string | null;
  trackingType: "none" | "by_lot" | "by_serial";
  // Freeform note, unrelated to brandId below -- a pre-existing free-typed
  // field, null for every item created through this form going forward
  // (brandId is the real identity field now).
  brand: string | null;
  brandId: string | null;
  // Resolved display name for brandId, joined server-side -- null for
  // legacy items with no brandId set yet.
  brandName: string | null;
  equivalentGroupId: string | null;
  // Authoritative QOH comes from inventory.stock_balances, summed across
  // every warehouse this item has a balance row in -- "0" (not missing/
  // hidden) for an item with no stock_balances row at all yet.
  quantityOnHand: string;
  quantityReserved: string;
  quantityAvailable: string;
  warehouses: { warehouseId: string; warehouseName: string; quantityOnHand: string; quantityReserved: string }[];
};

export type CreateItemInput = {
  partName: string;
  partNo?: string;
  brand?: string;
  brandId: string;
  categoryId?: string;
  barcode?: string;
  unitId: string;
  companyId: string;
  trackingType?: "none" | "by_lot" | "by_serial";
  equivalentGroupId?: string;
  unitCost: number;
  unitSellPrice: number;
  taxRate?: number;
  reorderPoint?: number;
  isActive?: boolean;
  notes?: string;
  createdBy: string;
};

export type UpdateItemInput = Omit<CreateItemInput, "createdBy">;

const ITEMS_KEY = ["items"] as const;

export function useItems() {
  return useQuery({
    queryKey: ITEMS_KEY,
    queryFn: () => apiClient.get<InventoryItem[]>("/inventory/items"),
  });
}

export function useItem(id: string | undefined) {
  return useQuery({
    queryKey: [...ITEMS_KEY, id],
    queryFn: () => apiClient.get<InventoryItem>(`/inventory/items/${id}`),
    enabled: !!id,
  });
}

export function useCreateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateItemInput) => apiClient.post<InventoryItem>("/inventory/items", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

export function useUpdateItem(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<UpdateItemInput>) => apiClient.patch<InventoryItem>(`/inventory/items/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/inventory/items/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  });
}
