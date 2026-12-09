
import { useEffect, useMemo, useState } from "react";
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
import { RoleMultiSelect } from "@/components/shared/RoleMultiSelect.tsx";

import { useRoles } from "@/api/roles.ts";
import {
  useUserRoleIds,
  useReplaceUserRoles,
  type User,
} from "@/api/users.ts";
import { ApiError } from "@/api/client.ts";

// Role management only -- department changes go through
// HrAccountDepartmentDialog instead (same separation of concerns as the
// Admin Users module's own UserRolesDialog/TransferDepartmentDialog).
export function HrAccountRolesDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}) {
  const { data: roles, isLoading: rolesLoading } = useRoles();

  const { data: currentRoleIds, isLoading: currentLoading } =
    useUserRoleIds(user?.id);

  const replace = useReplaceUserRoles(user?.id ?? "");

  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  useEffect(() => {
    if (open && currentRoleIds) {
      setSelectedRoleIds(currentRoleIds);
    }
  }, [open, currentRoleIds]);

  // [Company/department/role rules, claude_prompt.txt] Rule 4: "Roles
  // offered for an account are exclusive by type" -- a department member
  // sees only that department's roles; a system account sees only system
  // roles. Previously system roles were offered to every account; the
  // new mixing rule forbids holding both at once.
  const availableRoles = useMemo(() => {
    return (roles ?? []).filter((role) => {
      if (user?.departmentId != null) {
        return !role.isSystemRole && role.departmentId === user.departmentId;
      }
      return role.isSystemRole;
    });
  }, [roles, user?.departmentId]);

  const handleSave = async () => {
    // [Company/department/role rules, claude_prompt.txt] Rule 3: "reject
    // removing the last role."
    if (selectedRoleIds.length === 0) {
      toast.error("An account must have at least one role");
      return;
    }

    try {
      await replace.mutateAsync(selectedRoleIds);
      toast.success("Roles updated");
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to update roles",
      );
    }
  };

  const isLoading = rolesLoading || currentLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Roles for {user?.name ?? user?.username ?? "user"}</DialogTitle>
          <DialogDescription>
            Manage role assignments for this account.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-full rounded-md" />
            ))}
          </div>
        ) : (
          <RoleMultiSelect
            roles={availableRoles}
            value={selectedRoleIds}
            onChange={setSelectedRoleIds}
          />
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={replace.isPending}
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleSave}
            disabled={isLoading || replace.isPending}
          >
            {replace.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
