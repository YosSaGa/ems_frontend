import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useCreatePayrollComponent, PAYROLL_COMPONENT_TYPES, type PayrollComponentType } from "@/api/payroll-components.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

export function PayrollComponentFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { currentUserId } = useCurrentUser();
  const createComponent = useCreatePayrollComponent();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [componentType, setComponentType] = useState<PayrollComponentType>("earning");
  const [isStatutory, setIsStatutory] = useState(false);
  const [description, setDescription] = useState("");

  const reset = () => {
    setCode("");
    setName("");
    setComponentType("earning");
    setIsStatutory(false);
    setDescription("");
  };

  const handleSubmit = async () => {
    if (!code || !name) {
      toast.error("Code and name are required");
      return;
    }
    if (!currentUserId) {
      toast.error("Select a Current User first (sidebar) -- createdBy is required.");
      return;
    }
    try {
      await createComponent.mutateAsync({
        code: code.toUpperCase().replace(/\s+/g, "_"),
        name,
        componentType,
        isStatutory,
        description: description || undefined,
        createdBy: currentUserId,
      });
      toast.success("Component created");
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create component");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New Payroll Component</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Code *</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. TRANSPORT" />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={componentType} onValueChange={(v) => setComponentType(v as PayrollComponentType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYROLL_COMPONENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Transport Allowance" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="isStatutory" checked={isStatutory} onCheckedChange={(v) => setIsStatutory(v === true)} />
            <Label htmlFor="isStatutory" className="font-normal">
              Statutory (required by law, e.g. tax/social security)
            </Label>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createComponent.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createComponent.isPending}>
            {createComponent.isPending ? "Saving..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
