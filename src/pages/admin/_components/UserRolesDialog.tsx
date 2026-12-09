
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

// claude_prompt.txt ("User Department Transfer Workflow"), §4.3: this
// dialog is dedicated to Role Management only. Department changes go
// exclusively through TransferDepartmentDialog (opened from
// PersonFormDialog in Edit mode), which also replaces the department's
// Custom Roles and records transfer history -- none of which a plain
// `PUT /user-access/users/:id/roles` call does. A Department picker was
// added here once; removed again, since combining the two breaks §2
// rule 8 ("User Role Management must remain separate from Department
// Transfer") and rule 9 (a bare role-replace through this dialog has no
// department context, so it cannot tell System roles apart from the old
// department's Custom roles the way the dedicated transfer function
// does -- it would have silently dropped a user's System roles the
// moment their department changed here).
export function UserRolesDialog({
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

  // System roles are available to every user.
  // Custom roles are restricted to the user's department.
  const availableRoles = useMemo(() => {
    return (roles ?? []).filter((role) => {
      if (role.isSystemRole) return true;

      return (
        user?.departmentId != null &&
        role.departmentId === user.departmentId
      );
    });
  }, [roles, user?.departmentId]);

  const handleSave = async () => {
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
          <DialogTitle>
            Roles for {user?.name ?? user?.email ?? "user"}
          </DialogTitle>

          <DialogDescription>
            Manage role assignments for this user. To change their
            department, use Transfer Department from Edit User instead.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton
                key={index}
                className="h-8 w-full rounded-md"
              />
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
