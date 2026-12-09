import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { usePayrollComponents } from "@/api/payroll-components.ts";
import { usePayrollLineItems, useCreatePayrollLineItem, useDeletePayrollLineItem } from "@/api/payroll-line-items.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import type { PayrollRecord } from "@/api/payroll.ts";

const EDITABLE_STATUSES = ["draft", "calculated"];

export function LineItemForm({ record }: { record: PayrollRecord }) {
  const { currentUserId } = useCurrentUser();
  const { data: lineItems } = usePayrollLineItems(record.id);
  const { data: components } = usePayrollComponents();
  const createLineItem = useCreatePayrollLineItem();
  const deleteLineItem = useDeletePayrollLineItem();

  const [componentId, setComponentId] = useState("");
  const [amount, setAmount] = useState("");

  const editable = EDITABLE_STATUSES.includes(record.status);

  const handleAdd = async () => {
    const component = components?.find((c) => c.id === componentId);
    if (!component || !amount) {
      toast.error("Pick a component and enter an amount");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar).");
      return;
    }
    try {
      await createLineItem.mutateAsync({
        payrollRecordId: record.id,
        componentId: component.id,
        componentCodeSnapshot: component.code,
        componentNameSnapshot: component.name,
        componentType: component.componentType,
        amount: Number(amount),
        createdBy: currentUserId,
      });
      setComponentId("");
      setAmount("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add line item");
    }
  };

  return (
    <div className="space-y-3">
      {lineItems && lineItems.length > 0 && (
        <div className="space-y-1.5">
          {lineItems.map((li) => (
            <div key={li.id} className="flex items-center justify-between text-sm rounded-lg border px-3 py-2">
              <span>
                {li.componentNameSnapshot}
                <span className="text-muted-foreground ml-2 text-xs">({li.componentType})</span>
              </span>
              <div className="flex items-center gap-3">
                <span className="font-medium">{Number(li.amount).toLocaleString()}</span>
                {editable && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={async () => {
                      try {
                        await deleteLineItem.mutateAsync(li.id);
                      } catch (err) {
                        toast.error(err instanceof ApiError ? err.message : "Failed to remove");
                      }
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editable && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Select value={componentId || undefined} onValueChange={setComponentId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Component" />
              </SelectTrigger>
              <SelectContent>
                {(components ?? [])
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.componentType})
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <Input type="number" step="0.01" className="w-32" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Button size="sm" onClick={handleAdd} disabled={createLineItem.isPending} className="gap-1">
            <Plus className="w-3.5 h-3.5" />
            Add
          </Button>
        </div>
      )}
    </div>
  );
}
