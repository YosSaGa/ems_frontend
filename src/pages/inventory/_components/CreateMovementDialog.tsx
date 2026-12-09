import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { useCreateStockMovement, validateMovementSign, MOVEMENT_TYPES, type MovementType } from "@/api/stock-movements.ts";
import { useItems } from "@/api/items.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

const movementSchema = z
  .object({
    itemId: z.string().min(1, "Select an item"),
    movementType: z.enum(MOVEMENT_TYPES),
    quantity: z.preprocess((v) => Number(v), z.number().refine((n) => n !== 0, "Quantity cannot be zero")),
    unitCostAtMovement: z.preprocess((v) => Number(v), z.number().min(0, "Must be 0 or more")),
    notes: z.string().optional(),
  })
  .refine((data) => validateMovementSign(data.movementType, data.quantity) === null, {
    message: "Sign doesn't match the movement type",
    path: ["quantity"],
  });

type MovementFormValues = z.infer<typeof movementSchema>;

const DEFAULT_VALUES: MovementFormValues = {
  itemId: "",
  movementType: "receipt",
  quantity: 0,
  unitCostAtMovement: 0,
  notes: "",
};

const SIGN_HINT: Record<MovementType, string> = {
  receipt: "Positive quantity -- stock coming in.",
  issue: "Negative quantity -- stock going out.",
  return: "Positive quantity -- stock coming back.",
  adjustment: "Either sign -- a stock-take correction.",
};

export function CreateMovementDialog({ open, onOpenChange, defaultItemId }: { open: boolean; onOpenChange: (open: boolean) => void; defaultItemId?: string }) {
  const { currentUserId } = useCurrentUser();
  const { data: items } = useItems();
  const createMovement = useCreateStockMovement();

  const form = useForm<MovementFormValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (open) {
      form.reset({ ...DEFAULT_VALUES, itemId: defaultItemId ?? "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultItemId]);

  const movementType = form.watch("movementType");

  const onSubmit = async (values: MovementFormValues) => {
    try {
      await createMovement.mutateAsync({ ...values, performedBy: currentUserId ?? undefined });
      toast.success("Stock movement recorded");
      onOpenChange(false);
    } catch (err) {
      // The backend remains authoritative even after client-side sign
      // validation passes -- e.g. its own CHECK constraints -- surface
      // whatever it actually says.
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New Stock Movement</DialogTitle>
          <DialogDescription>For manual receipts, issues, returns or stock-take adjustments. quantityOnHand updates automatically.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="itemId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select an item" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(items ?? []).map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.partName} {item.partNo ? `(${item.partNo})` : ""}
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
              name="movementType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Movement Type *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MOVEMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>{SIGN_HINT[movementType]}</FormDescription>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity *</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unitCostAtMovement"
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
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea rows={2} placeholder="Optional" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createMovement.isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMovement.isPending}>
                {createMovement.isPending ? "Saving..." : "Record Movement"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
