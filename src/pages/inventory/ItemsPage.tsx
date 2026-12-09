import { useMemo, useState } from "react";
import { Box, Plus, Search, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { ItemFormDialog } from "./_components/ItemFormDialog.tsx";
import { useItems, useDeleteItem, type InventoryItem } from "@/api/items.ts";
import { ApiError } from "@/api/client.ts";

export default function ItemsPage() {
  const { data: items, isLoading, isError, error, refetch } = useItems();
  const deleteItem = useDeleteItem();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    // Client-side filtering only -- inventory.items has no search endpoint
    // (every list endpoint in ems-backend returns the whole table today).
    return items.filter((i) => i.partName.toLowerCase().includes(q) || (i.partNo ?? "").toLowerCase().includes(q));
  }, [items, search]);

  const handleEdit = (item: InventoryItem) => {
    setEditItem(item);
    setFormOpen(true);
  };

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditItem(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteItem.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.partName}"`);
      setDeleteTarget(null);
    } catch (err) {
      // e.g. ON DELETE RESTRICT from job_parts still referencing this item
      // -- surfaced as a 409 by rethrowDbError.
      toast.error(err instanceof ApiError ? err.message : "Failed to delete item");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Inventory Items"
        description="The item catalog. Quantity on Hand/Reserved/Available come from the stock balance ledger, summed across every warehouse."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Add Item
          </Button>
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by part name or number..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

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
                <ErrorStateTitle>Couldn't load items</ErrorStateTitle>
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
                  <Box />
                </EmptyMedia>
                <EmptyTitle>No items found</EmptyTitle>
                <EmptyDescription>{search ? "Try a different search." : "Add your first inventory item to get started."}</EmptyDescription>
              </EmptyHeader>
              {!search && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Item
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Tracking</TableHead>
                    <TableHead>On Hand</TableHead>
                    <TableHead>Reserved</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium">{item.partName}</div>
                        {item.partNo && <div className="text-xs text-muted-foreground">{item.partNo}</div>}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.categoryName ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{item.unit || "—"}</TableCell>
                      <TableCell className="text-muted-foreground capitalize">{item.trackingType.replace(/_/g, " ")}</TableCell>
                      <TableCell>
                        <span className="font-medium">{Number(item.quantityOnHand).toLocaleString()}</span>
                        {item.reorderPoint !== null && Number(item.quantityOnHand) <= Number(item.reorderPoint) && (
                          <Badge variant="destructive" className="ml-2">
                            Low stock
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{Number(item.quantityReserved).toLocaleString()}</TableCell>
                      <TableCell className="font-medium">{Number(item.quantityAvailable).toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={item.isActive ? "default" : "secondary"}>{item.isActive ? "Active" : "Inactive"}</Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(item)}>
                              <Pencil className="w-4 h-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(item)}>
                              <Trash2 className="w-4 h-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ItemFormDialog open={formOpen} onOpenChange={handleFormOpenChange} item={editItem} />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.partName}"?`}
        description="This cannot be undone. If this item still has job parts referencing it, the backend will reject the delete rather than orphaning that history."
        confirmLabel="Delete"
        destructive
        loading={deleteItem.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
