
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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

import { useDepartments, useTransferUserDepartment } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useRoles } from "@/api/roles.ts";
import type { User } from "@/api/users.ts";
import { ApiError } from "@/api/client.ts";

// Department changes go through the existing transfer endpoint (same one
// the Admin Users module uses), not a plain PATCH -- changing department
// also replaces the account's custom (department-scoped) roles, which a
// bare PATCH .../department would not do.
// [Company/department/role rules, claude_prompt.txt] Rule 5: "a
// department member goes through the existing transfer flow (company,
// then department, then roles)." The company picker here is a filter on
// the department list, same as CreateAccountWizard's -- the transfer
// endpoint itself only takes a department id; its company is derived
// server-side.
export function HrAccountDepartmentDialog({
  open,
  onOpenChange,
  user,
  currentDepartmentName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  currentDepartmentName?: string;
}) {
  const { data: companies, isLoading: companiesLoading, isError: companiesError } = useCompanies(true);

  const [companyId, setCompanyId] = useState("");

  const {
    data: departments,
    isLoading: departmentsLoading,
    isError: departmentsError,
  } = useDepartments(true, companyId || undefined);

  const { data: roles, isLoading: rolesLoading, isError: rolesError } = useRoles();

  const transfer = useTransferUserDepartment();

  const [targetDepartmentId, setTargetDepartmentId] = useState("");
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setCompanyId("");
      setTargetDepartmentId("");
      setSelectedRoleIds([]);
    }
  }, [open, user?.id]);

  const availableDepartments = useMemo(
    () => (departments ?? []).filter((department) => department.id !== user?.departmentId),
    [departments, user?.departmentId],
  );

  const targetRoles = useMemo(
    () => (roles ?? []).filter((role) => !role.isSystemRole && role.departmentId === targetDepartmentId),
    [roles, targetDepartmentId],
  );

  const selectedDepartment = availableDepartments.find((department) => department.id === targetDepartmentId);

  const handleCompanyChange = (nextCompanyId: string) => {
    setCompanyId(nextCompanyId);
    setTargetDepartmentId("");
    setSelectedRoleIds([]);
  };

  const handleDepartmentChange = (departmentId: string) => {
    setTargetDepartmentId(departmentId);
    setSelectedRoleIds([]);
  };

  const handleTransfer = async () => {
    if (!user || !targetDepartmentId) {
      toast.error("Please select a destination department");
      return;
    }

    // [Company/department/role rules, claude_prompt.txt] Rule 3: "reject
    // a transfer with an empty role list."
    if (selectedRoleIds.length === 0) {
      toast.error("Select at least one role");
      return;
    }

    try {
      await transfer.mutateAsync({
        userId: user.id,
        newDepartmentId: targetDepartmentId,
        newRoleIds: selectedRoleIds,
      });

      toast.success("Department updated");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update department");
    }
  };

  const isLoading = departmentsLoading || rolesLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Change Department</DialogTitle>
          <DialogDescription>
            Move this account to another department and assign its custom roles.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="rounded-md border p-3 space-y-2">
            <div>
              <p className="text-xs text-muted-foreground">Account</p>
              <p className="text-sm font-medium">{user?.name ?? user?.username ?? "Unknown"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Current Department</p>
              <p className="text-sm font-medium">{currentDepartmentName ?? "Not assigned"}</p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Company</label>

            {companiesLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : companiesError ? (
              <p className="text-sm text-destructive">Unable to load companies. Please try again.</p>
            ) : (
              <Select value={companyId} onValueChange={handleCompanyChange} disabled={transfer.isPending}>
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

          <div className="space-y-2">
            <label className="text-sm font-medium">Destination Department</label>

            {!companyId ? (
              <p className="text-xs text-muted-foreground">Select a company first.</p>
            ) : departmentsLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : departmentsError ? (
              <p className="text-sm text-destructive">Unable to load departments. Please try again.</p>
            ) : (
              <Select value={targetDepartmentId} onValueChange={handleDepartmentChange} disabled={transfer.isPending}>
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

            {!departmentsLoading && !departmentsError && availableDepartments.length === 0 && (
              <p className="text-xs text-muted-foreground">No other active departments are available.</p>
            )}
          </div>

          {targetDepartmentId && (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium">Custom Roles</p>
                <p className="text-xs text-muted-foreground">
                  Select the roles to assign in {selectedDepartment?.name ?? "the destination department"}.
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
                  This department has no roles yet.{" "}
                  <Link
                    to={`/hr/roles?departmentId=${targetDepartmentId}&departmentName=${encodeURIComponent(selectedDepartment?.name ?? "")}`}
                    className="text-primary underline"
                  >
                    Create one
                  </Link>
                  {" "}-- a transfer requires at least one role.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={transfer.isPending}>
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleTransfer}
            disabled={isLoading || transfer.isPending || !user || !targetDepartmentId}
          >
            {transfer.isPending ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
