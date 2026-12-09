import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { History } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { stockMovementsQuery } from "@/api/stock-movements.ts";
import { useItems } from "@/api/items.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { formatDateTime } from "@/lib/datetime.ts";

// [v55 -- Project-level Parts, Stock Activity, Cost & Sales Aggregation]
// Read-only, Project-scoped view of the same physical stock ledger
// (inventory.stock_ledger -- v63) StockActivitySection.tsx already shows
// per Work Order (v52) -- this component does not read or write it any
// differently, it only fetches the existing GET /inventory/stock-
// movements?workOrderId= once per Work Order on the Project (useQueries,
// parallel) and concatenates the already-correct rows, sorted by date. No
// movement is synthesized, duplicated, or modified -- every row rendered
// here is a real stock_ledger row returned by the backend, unchanged.
export function ProjectStockActivitySection({ workOrders }: { workOrders: { id: string; number: string }[] }) {
  const results = useQueries({ queries: workOrders.map((w) => stockMovementsQuery({ workOrderId: w.id })) });
  const { data: items } = useItems();
  const { data: teamMembers } = useTeamMembers();

  const isLoading = workOrders.length > 0 && results.some((r) => r.isLoading);
  const itemsById = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const woNumberById = useMemo(() => new Map(workOrders.map((w) => [w.id, w.number])), [workOrders]);
  const teamMemberName = (id: string | null) => (id ? (teamMembers?.find((m) => m.id === id)?.name ?? id) : "—");

  // Concatenate each Work Order's own, already-correct rows -- no
  // recomputation, no merge-by-item (unlike the parts summary, a stock
  // movement is an individual ledger event, not something to aggregate).
  const movements = useMemo(
    () =>
      results
        .filter((r) => r.data)
        .flatMap((r) => r.data!)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [results],
  );

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <History className="w-4 h-4 text-muted-foreground" />
          Stock Activity
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">Physical stock movements across every Work Order on this Project.</p>
      </div>

      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : movements.length === 0 ? (
        <Empty className="py-8 rounded-lg border border-dashed">
          <EmptyMedia variant="icon">
            <History className="text-muted-foreground/60" />
          </EmptyMedia>
          <EmptyTitle>No stock activity yet</EmptyTitle>
          <EmptyDescription>Issued or returned material across this Project's Work Orders will show up here.</EmptyDescription>
        </Empty>
      ) : (
        <div className="rounded-lg border overflow-hidden overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Work Order</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Performed By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.map((m) => {
                const item = itemsById.get(m.itemId);
                const qty = Number(m.quantity);
                return (
                  <TableRow key={m.id}>
                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{formatDateTime(m.createdAt)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{m.workOrderId ? (woNumberById.get(m.workOrderId) ?? m.workOrderId) : "—"}</TableCell>
                    <TableCell className="font-medium">{item?.partName ?? m.itemId}</TableCell>
                    <TableCell>
                      <StatusBadge value={m.movementType} />
                    </TableCell>
                    <TableCell className={qty < 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}>
                      {qty > 0 ? "+" : ""}
                      {qty.toLocaleString()} {item?.unit ?? ""}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">{teamMemberName(m.performedByTeamMemberId)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
