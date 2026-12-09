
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { RoleMultiSelect } from "@/components/shared/RoleMultiSelect.tsx";

import { useDepartments } from "@/api/departments.ts";
import { useRoles } from "@/api/roles.ts";
import {
  useConvertToDepartmentMember,
  useConvertToSystemAccount,
  type User,
} from "@/api/users.ts";
import { ApiError } from "@/api/client.ts";

// [Company/department/role rules, claude_prompt.txt] Rule 6: "Changing
// account type is an explicit action." Handles both directions -- which
// one depends on whether `user` currently has a department.
export function HrConvertAccountTypeDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}) {
  const isCurrentlyDepartmentMember = user?.departmentId != null;

  const { data: roles, isLoading: rolesLoading, isError: rolesError } = useRoles();

  // Only a department member -> system account conversion needs this;
  // harmless (and unused) otherwise.
  const { data: departments, isLoading: departmentsLoading, isError: departmentsError } = useDepartments(
    true,
    user?.companyId,
  );

  const convertToSystem = useConvertToSystemAccount(user?.id ?? "");
  const convertToDepartment = useConvertToDepartmentMember(user?.id ?? "");

  const [targetDepartmentId, setTargetDepartmentId] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setTargetDepartmentId("");
      setSelectedRoleIds([]);
    }
  }, [open, user?.id]);

  // Same company as the account's current one, excluding none -- a
  // system account has no department to exclude.
  const availableDepartments = departments ?? [];

  const systemRoles = useMemo(() => (roles ?? []).filter((role) => role.isSystemRole), [roles]);
  const departmentRoles = useMemo(
    () => (roles ?? []).filter((role) => !role.isSystemRole && role.departmentId === targetDepartmentId),
    [roles, targetDepartmentId],
  );

  const handleDepartmentChange = (departmentId: string) => {
    setTargetDepartmentId(departmentId);
    setSelectedRoleIds([]);
  };

  const isPending = convertToSystem.isPending || convertToDepartment.isPending;

  const handleConvert = async () => {
    if (!user) return;

    if (selectedRoleIds.length === 0) {
      toast.error("Select at least one role");
      return;
    }

    try {
      if (isCurrentlyDepartmentMember) {
        await convertToSystem.mutateAsync({ roleIds: selectedRoleIds });
      } else {
        if (!targetDepartmentId) {
          toast.error("Please select a department");
          return;
        }
        await convertToDepartment.mutateAsync({ departmentId: targetDepartmentId, roleIds: selectedRoleIds });
      }

      toast.success("Account type changed");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to change account type");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isCurrentlyDepartmentMember ? "Convert to System Account" : "Convert to Department Member"}
          </DialogTitle>
          <DialogDescription>
            {isCurrentlyDepartmentMember
              ? "Removes all department roles and clears the department. The company stays the same."
              : "Removes all system roles and assigns a department in the same company."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {!isCurrentlyDepartmentMember && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Department</label>

              {departmentsLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : departmentsError ? (
                <p className="text-sm text-destructive">Unable to load departments. Please try again.</p>
              ) : (
                <Select value={targetDepartmentId} onValueChange={handleDepartmentChange} disabled={isPending}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableDepartments.map((department) => (
                      <SelectItem key={department.id} value={department.id}>
                        {department.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Roles *</label>
            <RoleMultiSelect
              roles={isCurrentlyDepartmentMember ? systemRoles : departmentRoles}
              value={selectedRoleIds}
              onChange={setSelectedRoleIds}
              disabled={!isCurrentlyDepartmentMember && !targetDepartmentId}
              disabledPlaceholder="Select a department first"
              isLoading={rolesLoading}
              isError={rolesError}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="button" onClick={handleConvert} disabled={isPending || !user}>
            {isPending ? "Saving..." : "Convert"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
