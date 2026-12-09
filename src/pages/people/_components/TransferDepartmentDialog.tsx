
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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

import { RoleMultiSelect } from "@/components/shared/RoleMultiSelect.tsx";

import {
  useDepartments,
  useTransferUserDepartment,
} from "@/api/departments.ts";
import { useRoles } from "@/api/roles.ts";
import type { User } from "@/api/users.ts";
import { ApiError } from "@/api/client.ts";

type TransferDepartmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  currentDepartmentName?: string;
};

export function TransferDepartmentDialog({
  open,
  onOpenChange,
  user,
  currentDepartmentName,
}: TransferDepartmentDialogProps) {
  const {
    data: departments,
    isLoading: departmentsLoading,
    isError: departmentsError,
  } = useDepartments(true);

  const {
    data: roles,
    isLoading: rolesLoading,
    isError: rolesError,
  } = useRoles();

  const transfer = useTransferUserDepartment();

  const [targetDepartmentId, setTargetDepartmentId] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setTargetDepartmentId("");
      setSelectedRoleIds([]);
      setNote("");
    }
  }, [open, user?.id]);

  // Exclude the user's current department from the destination list.
  const availableDepartments = useMemo(
    () =>
      (departments ?? []).filter(
        (department) => department.id !== user?.departmentId,
      ),
    [departments, user?.departmentId],
  );

  // Only show custom roles belonging to the selected destination department.
  const targetRoles = useMemo(
    () =>
      (roles ?? []).filter(
        (role) =>
          !role.isSystemRole &&
          role.departmentId === targetDepartmentId,
      ),
    [roles, targetDepartmentId],
  );

  const selectedDepartment = availableDepartments.find(
    (department) => department.id === targetDepartmentId,
  );

  const handleDepartmentChange = (departmentId: string) => {
    setTargetDepartmentId(departmentId);
    setSelectedRoleIds([]);
  };

  const handleTransfer = async () => {
    if (!user || !targetDepartmentId) {
      toast.error("Please select a destination department");
      return;
    }

    try {
      await transfer.mutateAsync({
        userId: user.id,
        newDepartmentId: targetDepartmentId,
        newRoleIds: selectedRoleIds,
        note: note.trim() || null,
      });

      toast.success("Department transferred successfully");
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Failed to transfer department",
      );
    }
  };

  const isLoading = departmentsLoading || rolesLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Transfer Department</DialogTitle>
          <DialogDescription>
            Transfer this user to another department and assign its custom
            roles.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* User Information */}
          <div className="rounded-md border p-3 space-y-2">
            <div>
              <p className="text-xs text-muted-foreground">
                User
              </p>
              <p className="text-sm font-medium">
                {user?.name ?? user?.email ?? "Unknown user"}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Current Department
              </p>
              <p className="text-sm font-medium">
                {currentDepartmentName ?? "Not assigned"}
              </p>
            </div>
          </div>

          {/* Destination Department */}
          <div className="space-y-2">
            <label className="text-sm font-medium">
              Destination Department
            </label>

            {departmentsLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : departmentsError ? (
              <p className="text-sm text-destructive">
                Unable to load departments. Please try again.
              </p>
            ) : (
              <Select
                value={targetDepartmentId}
                onValueChange={handleDepartmentChange}
                disabled={transfer.isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>

                <SelectContent>
                  {availableDepartments.map((department) => (
                    <SelectItem
                      key={department.id}
                      value={department.id}
                    >
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {!departmentsLoading &&
              !departmentsError &&
              availableDepartments.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No other active departments are available.
                </p>
              )}
          </div>

          {/* Destination Department Roles */}
          {targetDepartmentId && (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium">
                  Custom Roles
                </p>

                <p className="text-xs text-muted-foreground">
                  Select the roles to assign in{" "}
                  {selectedDepartment?.name ?? "the destination department"}.
                </p>
              </div>

              <RoleMultiSelect
                roles={targetRoles}
                value={selectedRoleIds}
                onChange={setSelectedRoleIds}
                disabled={!targetDepartmentId || transfer.isPending}
                disabledPlaceholder="Select a destination department first"
                isLoading={rolesLoading}
                isError={rolesError}
              />

              {!rolesLoading && !rolesError && targetRoles.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No custom roles are available in this department.
                  You can continue without assigning a custom role.
                </p>
              )}
            </div>
          )}

          {/* Transfer Note */}
          <div className="space-y-2">
            <label
              htmlFor="transfer-note"
              className="text-sm font-medium"
            >
              Transfer Note
              <span className="text-muted-foreground font-normal">
                {" "}(Optional)
              </span>
            </label>

            <textarea
              id="transfer-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Enter the reason for this department transfer..."
              maxLength={1000}
              rows={3}
              disabled={transfer.isPending}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />

            <p className="text-xs text-muted-foreground text-right">
              {note.length}/1000
            </p>
          </div>

          {/* Transfer Information */}
          {targetDepartmentId && (
            <div className="rounded-md bg-muted p-3 space-y-1">
              <p className="text-sm font-medium">
                Important
              </p>

              <p className="text-xs text-muted-foreground">
                Existing custom roles will be replaced with the selected
                destination department roles. System roles will be retained.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={transfer.isPending}
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleTransfer}
            disabled={
              isLoading ||
              transfer.isPending ||
              !user ||
              !targetDepartmentId
            }
          >
            {transfer.isPending ? "Transferring..." : "Transfer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
