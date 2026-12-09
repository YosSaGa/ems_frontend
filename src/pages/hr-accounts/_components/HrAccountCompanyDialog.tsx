
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";

import { useCompanies } from "@/api/companies.ts";
import { useUpdateUser, type User } from "@/api/users.ts";
import { ApiError } from "@/api/client.ts";

// [Company/department/role rules, claude_prompt.txt] Rule 5: "a system
// account changes company directly ... with the same company picker in
// the UI." Only ever opened for a system account (no departmentId) --
// a department member's company change goes through
// HrAccountDepartmentDialog's transfer flow instead.
export function HrAccountCompanyDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}) {
  const { data: companies, isLoading, isError } = useCompanies(true);
  const updateUser = useUpdateUser(user?.id ?? "");

  const [companyId, setCompanyId] = useState("");

  useEffect(() => {
    if (open) setCompanyId(user?.companyId ?? "");
  }, [open, user?.companyId]);

  const handleSave = async () => {
    if (!user || !companyId) return;

    try {
      await updateUser.mutateAsync({ companyId });
      toast.success("Company updated");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update company");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change Company</DialogTitle>
          <DialogDescription>Move this system account to another company.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label className="text-sm font-medium">Company</label>

          {isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : isError ? (
            <p className="text-sm text-destructive">Unable to load companies. Please try again.</p>
          ) : (
            <Select value={companyId} onValueChange={setCompanyId} disabled={updateUser.isPending}>
              <SelectTrigger>
                <SelectValue placeholder="Select company" />
              </SelectTrigger>
              <SelectContent>
                {(companies ?? []).map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={updateUser.isPending}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isLoading || updateUser.isPending || !companyId}>
            {updateUser.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
