// Maps to /inventory/stock-movements -- inventory.stock_ledger on the
// current schema (v63; the old inventory.stock_movements table it used to
// be no longer exists, see PROGRESS_LOG.md v61-v63). Append-only: the
// backend exposes no PATCH/DELETE for this resource at all (a DB trigger
// rejects mutation outright), so this module only ever lists and creates.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

// Movement types as actually implemented in
// ems-backend/.../stock-movements/dto/create-stock-movement.dto.ts -- do not
// invent additional ones (e.g. no "transfer" or "sale" endpoint exists yet,
// even though the DB enum has more values than the API surfaces).
export const MOVEMENT_TYPES = ["receipt", "issue", "return", "adjustment"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export type StockMovement = {
  id: string;
  itemId: string;
  movementType: string;
  quantity: string;
  unitCostAtMovement: string;
  referenceType: string;
  referenceId: string | null;
  performedBy: string | null;
  notes: string | null;
  createdAt: string;
  // [Phase 2/3 -- Stock Movement + QOH foundation] Added to the backend
  // response in v48 (stock_movements.work_order_id/
  // .performed_by_team_member_id); this type just hadn't been updated to
  // read them until Phase 4 needed a Work-Order-scoped view.
  workOrderId: string | null;
  performedByTeamMemberId: string | null;
  // [v63] Real columns on the current schema -- always null for every
  // movement today (0 warehouses/locations/lots exist yet in this
  // dataset, and the Job-Part-driven trigger doesn't set warehouseId
  // either, see api/items.ts's own note on why stock_balances stays
  // empty). Carried through so this data isn't silently dropped once
  // warehouse/location/lot management exists.
  warehouseId: string | null;
  locationId: string | null;
  lotId: string | null;
  itemUnitId: string | null;
};

export type StockMovementFilter = { workOrderId?: string; itemId?: string };

export type CreateStockMovementInput = {
  itemId: string;
  movementType: MovementType;
  quantity: number;
  unitCostAtMovement: number;
  performedBy?: string;
  workOrderId?: string;
  performedByTeamMemberId?: string;
  // [v63] Optional, real columns -- see StockMovement.warehouseId's own
  // note. No picker UI sets these yet (no warehouses exist to pick from).
  warehouseId?: string;
  locationId?: string;
  lotId?: string;
  notes?: string;
};

const STOCK_MOVEMENTS_KEY = ["stock-movements"] as const;

function toQuery(filter?: StockMovementFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.workOrderId) params.set("workOrderId", filter.workOrderId);
  if (filter.itemId) params.set("itemId", filter.itemId);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// [v55 -- Project-level Parts/Cost aggregation] Shared query-options
// builder, same reasoning as job-parts.ts's jobPartsSummaryQuery -- lets
// ProjectStockActivitySection fetch one Work Order's ledger at a time via
// useQueries, with the exact same queryKey/fetch as useStockMovements
// below (cache-shared, not a second fetch path).
export function stockMovementsQuery(filter?: StockMovementFilter) {
  return {
    queryKey: [...STOCK_MOVEMENTS_KEY, filter] as const,
    queryFn: () => apiClient.get<StockMovement[]>(`/inventory/stock-movements${toQuery(filter)}`),
  };
}

// filter is optional and backward-compatible -- an unfiltered call (the
// existing StockMovementsPage usage) behaves exactly as before. A
// workOrderId filter uses the server-side ?workOrderId= param the backend
// already added in v48 (Phase 2/3) but no frontend caller used until now.
export function useStockMovements(filter?: StockMovementFilter) {
  return useQuery(stockMovementsQuery(filter));
}

export function useCreateStockMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStockMovementInput) => apiClient.post<StockMovement>("/inventory/stock-movements", input),
    onSuccess: () => {
      // A movement changes the affected item's quantityOnHand too --
      // invalidate both rather than guessing the new server state.
      void queryClient.invalidateQueries({ queryKey: STOCK_MOVEMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: ["items"] });
    },
  });
}

// Client-side sign validation mirroring stock-movements.service.ts's
// validateSign() -- the backend remains authoritative; this only gives a
// faster error before the round trip.
export function validateMovementSign(movementType: MovementType, quantity: number): string | null {
  if (movementType === "receipt" && quantity <= 0) return "Receipt movements must have a positive quantity.";
  if (movementType === "return" && quantity <= 0) return "Return movements must have a positive quantity.";
  if (movementType === "issue" && quantity >= 0) return "Issue movements must have a negative quantity.";
  return null; // adjustment: either sign is legitimate
}
