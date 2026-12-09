import { useMemo, useState } from "react";
import { History, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { CreateMovementDialog } from "./_components/CreateMovementDialog.tsx";
import { useStockMovements } from "@/api/stock-movements.ts";
import { useItems } from "@/api/items.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

export default function StockMovementsPage() {
  const { data: movements, isLoading, isError, error, refetch } = useStockMovements();
  const { data: items } = useItems();
  const { data: teamMembers } = useTeamMembers();
  const { data: workOrders } = useWorkOrders();
  const [itemFilter, setItemFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);

  const itemsById = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const teamMemberName = (id: string | null) => (id ? (teamMembers?.find((m) => m.id === id)?.name ?? id) : "—");
  const workOrderNumber = (id: string | null) => (id ? (workOrders?.find((w) => w.id === id)?.number ?? id) : "—");

  const filtered = useMemo(() => {
    if (!movements) return [];
    // Client-side filtering only -- no ?itemId= filter exists on this
    // endpoint yet (see frontend_plan.md / BACKEND_GAPS.md).
    if (itemFilter === "all") return movements;
    return movements.filter((m) => m.itemId === itemFilter);
  }, [movements, itemFilter]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Stock Movements"
        description="Every physical quantity change flows through this ledger. It's append-only -- correct a mistake with an offsetting entry, never an edit."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Movement
          </Button>
        }
      />

      <Select value={itemFilter} onValueChange={setItemFilter}>
        <SelectTrigger className="w-64">
          <SelectValue placeholder="Filter by item" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Items</SelectItem>
          {(items ?? []).map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {item.partName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load stock movements</ErrorStateTitle>
                <ErrorStateDescription>{error instanceof ApiError ? error.message : "Check that ems-backend is running."}</ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <History />
                </EmptyMedia>
                <EmptyTitle>No movements found</EmptyTitle>
                <EmptyDescription>{itemFilter !== "all" ? "Try a different item." : "Record your first stock movement."}</EmptyDescription>
              </EmptyHeader>
              {itemFilter === "all" && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Movement
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Unit Cost</TableHead>
                    <TableHead>Work Order</TableHead>
                    <TableHead>Performed By</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((m) => {
                    const item = itemsById.get(m.itemId);
                    const qty = Number(m.quantity);
                    return (
                      <TableRow key={m.id}>
                        <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{formatDateTime(m.createdAt)}</TableCell>
                        <TableCell className="font-medium">{item?.partName ?? m.itemId}</TableCell>
                        <TableCell>
                          <StatusBadge value={m.movementType} />
                        </TableCell>
                        <TableCell className={qty < 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}>
                          {qty > 0 ? "+" : ""}
                          {qty.toLocaleString()} {item?.unit ?? ""}
                        </TableCell>
                        <TableCell>${Number(m.unitCostAtMovement).toFixed(2)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{workOrderNumber(m.workOrderId)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{teamMemberName(m.performedByTeamMemberId)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{m.referenceType}</TableCell>
                        <TableCell className="text-muted-foreground text-xs max-w-40 truncate">{m.notes ?? "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateMovementDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
