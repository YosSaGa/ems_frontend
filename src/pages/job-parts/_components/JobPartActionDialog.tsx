import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { useRequestJobPart, useIssueJobPart, useUseJobPart, useReturnJobPart, useCancelJobPart, useJobPartWarehouses, type JobPart } from "@/api/job-parts.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { useMyTeamMember } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";

// [Entry-point rules -- Job Parts action reduction] 'use' and 'cancel' (for
// an issued/used row) no longer route through here as their own actions --
// 'use' is folded into 'return' below (one combined dialog, two explicit
// quantities), and "Cancel" on an issued/used row is a direct, dialog-less
// return of the full remaining quantity handled by JobPartsSection itself
// (it's really just Return with the amount pre-filled to "everything
// left"). This dialog still handles 'request'/'issue'/'cancel' exactly as
// before for a row still sitting in planned/requested (unreachable via the
// new create flow, but not retroactively migrated -- see api/job-parts.ts's
// displayActionsFor comment).
export type JobPartAction = "request" | "issue" | "return" | "cancel";

const COPY: Record<JobPartAction, { title: string; description: string; confirmLabel: string }> = {
  request: {
    title: "Request Part",
    description: "Moves this line from Planned to Requested. Optionally adjust the requested quantity.",
    confirmLabel: "Request",
  },
  issue: {
    title: "Issue Part",
    description: "Records that stock physically left for this line. This posts an 'issue' entry to the stock ledger.",
    confirmLabel: "Issue",
  },
  // [Return flow -- keep explicit Used + Returned, add a discrepancy check]
  // One dialog now asks for BOTH numbers explicitly rather than inferring
  // one from the other -- a lost/missing item would otherwise be silently
  // absorbed into "used" with no visibility. Either field can be left at 0
  // (e.g. return everything with nothing used, or record more usage with
  // nothing coming back yet), but at least one must be > 0.
  return: {
    title: "Return Part",
    description: "Record how much of the issued quantity was used and how much is coming back. Both are additional amounts on top of what's already recorded.",
    confirmLabel: "Submit",
  },
  cancel: {
    title: "Cancel Job Part",
    description: "This line will be marked cancelled and can no longer be requested, issued, used, or returned.",
    confirmLabel: "Cancel Line",
  },
};

function needsWarehouseSelection(action: JobPartAction, jobPart: JobPart): boolean {
  if (!jobPart.itemId) return false;
  if (action === "issue") return !jobPart.warehouseId;
  if (action === "return") return !jobPart.warehouseId;
  return false;
}

type FormValues = { quantityRequested?: number; quantityUsed?: number; quantityReturned?: number; warehouseId?: string };

function buildSchema(action: JobPartAction, needsWarehouse: boolean) {
  return z
    .object({
      quantityRequested: z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().positive("Must be greater than 0").optional()),
      quantityUsed: z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().min(0).optional()),
      quantityReturned: z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().min(0).optional()),
      warehouseId: z.string().optional(),
    })
    .refine((data) => !needsWarehouse || !!data.warehouseId, { message: "Select a warehouse", path: ["warehouseId"] })
    .refine((data) => action !== "return" || Number(data.quantityUsed ?? 0) > 0 || Number(data.quantityReturned ?? 0) > 0, {
      message: "Enter a Used or a Returned quantity (at least one must be greater than 0)",
      path: ["quantityReturned"],
    });
}

export function JobPartActionDialog({ action, jobPart, open, onOpenChange }: { action: JobPartAction | null; jobPart: JobPart | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { currentUserId } = useCurrentUser();
  const { me } = useMyTeamMember();
  const { data: warehouses } = useJobPartWarehouses();
  const id = jobPart?.id ?? "";

  const requestMutation = useRequestJobPart(id);
  const issueMutation = useIssueJobPart(id);
  const useMutationHook = useUseJobPart(id);
  const returnMutation = useReturnJobPart(id);
  const cancelMutation = useCancelJobPart(id);

  const needsWarehouse = action && jobPart ? needsWarehouseSelection(action, jobPart) : false;
  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(action ?? "return", needsWarehouse)),
    defaultValues: { quantityRequested: undefined, quantityUsed: undefined, quantityReturned: undefined, warehouseId: undefined },
  });

  if (!action || !jobPart) return null;
  const copy = COPY[action];
  const isPending = requestMutation.isPending || issueMutation.isPending || useMutationHook.isPending || returnMutation.isPending || cancelMutation.isPending;

  const knownWarehouse = jobPart.warehouseId ? warehouses?.find((w) => w.id === jobPart.warehouseId) : undefined;
  const activeWarehouses = warehouses ?? [];

  const onSubmit = async (values: FormValues) => {
    try {
      switch (action) {
        case "request":
          await requestMutation.mutateAsync({ quantityRequested: values.quantityRequested });
          break;
        case "issue":
          await issueMutation.mutateAsync({ quantity: values.quantityRequested!, issuedBy: currentUserId ?? undefined, warehouseId: values.warehouseId || undefined });
          break;
        case "return": {
          const usedQty = Number(values.quantityUsed ?? 0);
          const returnedQty = Number(values.quantityReturned ?? 0);
          if (usedQty > 0) {
            if (!me) {
              toast.error("No employee profile is linked to this user -- can't attribute this usage to a technician.");
              return;
            }
            await useMutationHook.mutateAsync({ quantity: usedQty, teamMemberId: me.id, createdBy: currentUserId ?? me.id });
          }
          if (returnedQty > 0) {
            const result = await returnMutation.mutateAsync({ quantity: returnedQty, issuedBy: currentUserId ?? undefined, warehouseId: values.warehouseId || undefined });
            // [Discrepancy check] return() always lands the row in the
            // terminal 'returned' status (no further action is ever
            // possible on it again) -- so this is the one moment issued
            // vs. used+returned can be checked with no more numbers still
            // to come. quantity_used here already reflects the usedQty
            // call just above, since returnMutation re-fetches the row
            // after its own update.
            const gap = Number(result.quantityIssued) - Number(result.quantityUsed) - Number(result.quantityReturned);
            if (gap > 0) {
              toast.warning(`Discrepancy: ${gap} ${result.unit} issued but neither used nor returned -- may be lost or missing.`, { duration: 8000 });
            }
          }
          break;
        }
        case "cancel":
          // Only reachable here for a planned/requested row (see the
          // module comment) -- JobPartsSection handles the issued/used
          // "return everything, closing it out" case directly (no
          // dialog), never through this switch.
          await cancelMutation.mutateAsync();
          break;
      }
      toast.success(action === "return" ? "Recorded" : `${copy.confirmLabel} succeeded`);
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
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="text-sm text-muted-foreground rounded-xl border border-border/70 bg-muted/40 p-3">
              <div className="font-medium text-foreground">{jobPart.partName}</div>
              <div className="mt-0.5">
                Requested {jobPart.quantityRequested} {jobPart.unit} · Issued {jobPart.quantityIssued} · Used {jobPart.quantityUsed} · Returned {jobPart.quantityReturned}
              </div>
            </div>

            {action === "request" && (
              <FormField
                control={form.control}
                name="quantityRequested"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Requested Quantity (optional)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="0.001" placeholder={jobPart.quantityRequested} {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {action === "issue" && (
              <FormField
                control={form.control}
                name="quantityRequested"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity to Issue *</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} step="0.001" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {action === "return" && (
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="quantityUsed"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Additional Quantity Used</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="0.001" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="quantityReturned"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantity Returned</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="0.001" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {(action === "issue" || action === "return") && jobPart.itemId && needsWarehouse && (
              <FormField
                control={form.control}
                name="warehouseId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warehouse *</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={action === "return" ? "No warehouse on record -- select one" : "Select a warehouse"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {activeWarehouses.map((w) => (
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
            )}

            {(action === "issue" || action === "return") && jobPart.itemId && !needsWarehouse && knownWarehouse && (
              <div className="text-xs text-muted-foreground">
                {action === "issue" ? "Issuing from" : "Returning to"}: <span className="font-medium text-foreground">{knownWarehouse.name}</span> ({knownWarehouse.code})
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Back
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Working..." : copy.confirmLabel}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
