import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { useCreateItem, useUpdateItem, type InventoryItem } from "@/api/items.ts";
import { useUnits } from "@/api/units.ts";
import { useItemCategories } from "@/api/item-categories.ts";
import { useCompanies } from "@/api/companies.ts";
import { useBrands } from "@/api/brands.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

// Optional numeric fields come through as "" from an empty <Input> --
// coerce that to undefined before the min(0) check, rather than failing
// validation on an empty optional field.
const optionalNonNegativeNumber = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
  z.number().min(0, "Must be 0 or more").optional(),
);

// [v62] `unit`/`category` are now real FKs (unitId/categoryId), not
// free-typed strings -- the schema no longer has plain text columns for
// either (see api/items.ts). unitId is required (every catalog item needs
// a real unit of measure); categoryId stays optional.
//
// [Merge step 1] companyId/brandId are now required too -- the backend
// entity was missing brandId entirely and never set companyId, so every
// real create attempt 500'd. Three real companies exist (Cirrus Air/
// Marine/Service), so companyId can't be silently defaulted; brandId is a
// genuine per-item attribute (the manufacturer identity), so it can't be
// defaulted either -- both need a real selector.
const itemSchema = z.object({
  partName: z.string().min(1, "Part name is required"),
  partNo: z.string().optional(),
  brandId: z.string().min(1, "Brand is required"),
  categoryId: z.string().optional(),
  unitId: z.string().min(1, "Unit is required"),
  companyId: z.string().min(1, "Company is required"),
  unitCost: z.preprocess((v) => Number(v), z.number().min(0, "Must be 0 or more")),
  unitSellPrice: z.preprocess((v) => Number(v), z.number().min(0, "Must be 0 or more")),
  reorderPoint: optionalNonNegativeNumber,
  isActive: z.boolean(),
  notes: z.string().optional(),
});

type ItemFormValues = z.infer<typeof itemSchema>;

const DEFAULT_VALUES: ItemFormValues = {
  partName: "",
  partNo: "",
  brandId: "",
  categoryId: "",
  unitId: "",
  companyId: "",
  unitCost: 0,
  unitSellPrice: 0,
  reorderPoint: undefined,
  isActive: true,
  notes: "",
};

export function ItemFormDialog({ open, onOpenChange, item }: { open: boolean; onOpenChange: (open: boolean) => void; item?: InventoryItem | null }) {
  const { currentUserId } = useCurrentUser();
  const { data: units } = useUnits();
  const { data: categories } = useItemCategories();
  const { data: companies } = useCompanies();
  const { data: brands } = useBrands();
  const createItem = useCreateItem();
  const updateItem = useUpdateItem(item?.id ?? "");
  const isEditing = !!item;

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    if (item) {
      form.reset({
        partName: item.partName,
        partNo: item.partNo ?? "",
        brandId: item.brandId ?? "",
        categoryId: item.categoryId ?? "",
        unitId: item.unitId,
        companyId: item.companyId,
        unitCost: Number(item.unitCost),
        unitSellPrice: Number(item.unitSellPrice),
        reorderPoint: item.reorderPoint ? Number(item.reorderPoint) : undefined,
        isActive: item.isActive,
        notes: item.notes ?? "",
      });
    } else {
      form.reset(DEFAULT_VALUES);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const onSubmit = async (values: ItemFormValues) => {
    const payload = { ...values, categoryId: values.categoryId || undefined };
    try {
      if (isEditing) {
        await updateItem.mutateAsync(payload);
        toast.success("Item updated");
      } else {
        if (!currentUserId) {
          toast.error("Select a Current User first (sidebar) -- createdBy is required.");
          return;
        }
        await createItem.mutateAsync({ ...payload, createdBy: currentUserId });
        toast.success("Item created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  const isPending = createItem.isPending || updateItem.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Item" : "Add Inventory Item"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="partName"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Part Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Widget" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="partNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Part No. / SKU</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="No category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(categories ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="unitId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit *</FormLabel>
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a unit" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(units ?? []).map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.name}
                            {u.abbreviation ? ` (${u.abbreviation})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="companyId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company *</FormLabel>
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a company" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(companies ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="brandId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Brand *</FormLabel>
                    <Select value={field.value || undefined} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a brand" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(brands ?? []).map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reorderPoint"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reorder Point</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="0.001" placeholder="Optional" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="unitCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Cost *</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unitSellPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Sell Price *</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Quantity on Hand is deliberately NOT a field here -- it's
                read-only, aggregated from inventory.stock_balances (summed
                across warehouses). A new item starts with no stock_balances
                row at all (QOH displays as 0); real stock arrives through
                the stock ledger, never through this form. */}

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea rows={2} placeholder="Optional" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="font-normal">Active</FormLabel>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : isEditing ? "Save Changes" : "Add Item"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
