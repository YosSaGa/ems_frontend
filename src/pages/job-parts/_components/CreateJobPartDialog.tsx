import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { useCreateJobPart, useJobPartWarehouses, type JobPart } from "@/api/job-parts.ts";
import { useItems } from "@/api/items.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { apiClient, ApiError } from "@/api/client.ts";

// [Entry-point rules -- Job Parts form overhaul] Reduced to the minimum
// real input: which warehouse, which item, how many. Everything else is
// derived automatically:
//   - work order/session context: passed in as props from the one
//     remaining place this dialog is ever opened from (a Work Order's
//     already-known, already-expanded row on /job-parts) -- never asked,
//     never picked.
//   - unit cost/sell price, part name/no./unit: snapshotted server-side
//     from the chosen catalog item (job-parts.service.ts's existing
//     create() logic, unchanged) -- never asked here.
//   - requester: the authenticated caller (job-parts.service.ts's
//     @CurrentUser(), unchanged) -- never asked here.
//   - source: hardcoded 'additional'. The old Planned/Additional choice
//     only ever mattered for the old two-step Request-then-Issue
//     workflow (quantityPlanned only has meaning for a 'planned' row that
//     hasn't been issued yet); this form issues immediately (see onSubmit
//     below), so there's no separate "planning ahead" moment left to
//     capture -- flagged as a judgment call in PROGRESS_LOG.md, not
//     silently resolved.
//   - the old "no catalog item -- enter a custom part by hand" fallback
//     (partName/unit/unitCost/unitSellPrice) is DROPPED from this form --
//     the task's own framing ("unit cost from the item") assumes a
//     catalog item is always chosen. Flagged as a real capability removal
//     in PROGRESS_LOG.md: a non-catalog part can no longer be added
//     through this UI at all.
//
// [Two-action reduction] Submitting this form does TWO backend calls: the
// existing create() (lands the row at 'requested' -- the only legal
// insert state for source='additional', operations.enforce_job_part_
// insert_status still governs this, unchanged) immediately followed by
// the existing issue() with the same warehouse/quantity. Built with a raw
// apiClient.post call rather than useIssueJobPart(id) -- that hook needs
// an id at hook-call time, which doesn't exist until create() resolves.
// The row the user actually sees is already 'issued' by the time the
// dialog closes; Request and Issue never appear as separate buttons --
// JobPartsSection only ever shows Return/Cancel for it from here on (see
// api/job-parts.ts's displayActionsFor).
const formSchema = z.object({
  warehouseId: z.string().min(1, "Required"),
  itemId: z.string().min(1, "Required"),
  quantity: z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().positive("Must be greater than 0")),
});

type FormValues = z.infer<typeof formSchema>;

export function CreateJobPartDialog({
  open,
  onOpenChange,
  workOrderId,
  workSessionId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrderId: string;
  workSessionId?: string;
}) {
  const { currentUserId } = useCurrentUser();
  const { data: warehouses } = useJobPartWarehouses();
  const { data: items } = useItems();
  const createJobPart = useCreateJobPart();
  const queryClient = useQueryClient();
  const [isIssuing, setIsIssuing] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { warehouseId: "", itemId: "", quantity: undefined },
  });

  useEffect(() => {
    if (open) form.reset({ warehouseId: "", itemId: "", quantity: undefined });
  }, [open, form]);

  const isPending = createJobPart.isPending || isIssuing;

  const onSubmit = async (values: FormValues) => {
    try {
      const created = await createJobPart.mutateAsync({
        workOrderId,
        workSessionId,
        itemId: values.itemId,
        source: "additional",
        quantityRequested: values.quantity,
        warehouseId: values.warehouseId,
        createdBy: currentUserId ?? "",
      });
      setIsIssuing(true);
      try {
        await apiClient.post<JobPart>(`/job-parts/${created.id}/issue`, {
          quantity: values.quantity,
          issuedBy: currentUserId ?? undefined,
          warehouseId: values.warehouseId,
        });
      } finally {
        setIsIssuing(false);
        void queryClient.invalidateQueries({ queryKey: ["job-parts"] });
        void queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
        void queryClient.invalidateQueries({ queryKey: ["items"] });
      }
      toast.success("Job part added and issued");
      onOpenChange(false);
      form.reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) form.reset();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Job Part</DialogTitle>
          <DialogDescription>Picks the warehouse, item, and quantity -- everything else (cost, requester, work order context) is derived automatically, and the part is issued immediately.</DialogDescription>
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
                        <SelectValue placeholder="Select a catalog item" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(items ?? []).map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                          {i.partName} {i.partNo ? `(${i.partNo})` : ""}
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
              name="warehouseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouse *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a warehouse" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(warehouses ?? []).map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name} ({w.code})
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
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quantity *</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} step="0.001" {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Adding..." : "Add & Issue"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
