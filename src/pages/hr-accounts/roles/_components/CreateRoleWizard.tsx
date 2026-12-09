
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form.tsx";

import { useCreateRole } from "@/api/roles.ts";
import { useDepartments, type Department } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useSettingsModules, usePermissions, type Permission } from "@/api/permissions.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { apiClient, ApiError } from "@/api/client.ts";

const ACTION_ORDER = ["read", "create", "update", "delete", "approve", "export"];
function sortActions(actions: string[]): string[] {
  return [...actions].sort((a, b) => {
    const ai = ACTION_ORDER.indexOf(a);
    const bi = ACTION_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}
function actionLabel(action: string): string {
  return action.charAt(0).toUpperCase() + action.slice(1);
}

// [HR module creation flows, claude_prompt.txt] Flow 2, step 1 schema.
// "Name (unique within the department)" -- uniqueness itself is enforced
// by the database's own partial unique indexes (idx_roles_system_name /
// idx_roles_department_name) via the existing create-role error path;
// not duplicated here client-side, same as the existing (Admin)
// RoleFormDialog never pre-checks name uniqueness either.
const detailsSchema = z
  .object({
    type: z.enum(["department", "system"]),
    // [Company/department/role rules, claude_prompt.txt] Part 1a: "choose
    // company, then a department of that company." Required only for the
    // department-role path -- enforced below, not by the field's own
    // base type.
    companyId: z.string().optional(),
    departmentId: z.string().optional(),
    name: z.string().trim().min(1, "Name is required").max(100),
    description: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "department" && !data.companyId) {
      ctx.addIssue({ code: "custom", path: ["companyId"], message: "Company is required for a department role" });
    }
    if (data.type === "department" && !data.departmentId) {
      ctx.addIssue({ code: "custom", path: ["departmentId"], message: "Department is required for a department role" });
    }
  });

type DetailsValues = z.infer<typeof detailsSchema>;

export function CreateRoleWizard({
  open,
  onOpenChange,
  initialDepartmentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // [Flow 1 -> Flow 2 handoff] "the department preselected", coming from
  // DepartmentsPage's "Create a Role" offer after saving a department.
  initialDepartmentId?: string;
}) {
  const { roles: currentUserRoles } = useCurrentUser();
  // [Flow 2, step 1] "Offer the system role type only to Owner/Admin."
  // UI-level gating only -- RoleService.create() enforces the same rule
  // server-side regardless (claude_prompt.txt: "This must be enforced in
  // the backend, not only hidden in the UI").
  const canCreateSystemRole = currentUserRoles.includes("Owner") || currentUserRoles.includes("Admin");

  // [Company/department/role rules, claude_prompt.txt] Part 1a: "company
  // and department are preselected and locked" when arriving from a
  // department's own "Create a Role" hand-off.
  const locked = !!initialDepartmentId;

  const [step, setStep] = useState<1 | 2>(1);
  const [details, setDetails] = useState<DetailsValues | null>(null);
  const [checkedPermissionIds, setCheckedPermissionIds] = useState<Set<string>>(new Set());

  const { data: companies, isLoading: isLoadingCompanies } = useCompanies(true);
  const { data: modules, isLoading: modulesLoading } = useSettingsModules();
  const { data: permissions, isLoading: permissionsLoading } = usePermissions();

  const createRole = useCreateRole();
  const queryClient = useQueryClient();

  const form = useForm<DetailsValues>({
    resolver: zodResolver(detailsSchema),
    defaultValues: { type: "department", companyId: "", departmentId: initialDepartmentId ?? "", name: "", description: "" },
  });

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setDetails(null);
    setCheckedPermissionIds(new Set());
    form.reset({ type: "department", companyId: "", departmentId: initialDepartmentId ?? "", name: "", description: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDepartmentId]);

  const companyId = form.watch("companyId");

  // [Company/department/role rules, claude_prompt.txt] "the department
  // list is filtered by the chosen company" -- fetched unfiltered in the
  // locked hand-off case too, so the preselected department's own name
  // still resolves for display.
  const { data: departments } = useDepartments(true, locked ? undefined : companyId || undefined);

  // Locked hand-off: the department is already known by id, but its
  // company isn't passed through the URL -- derive it once the full
  // (unfiltered) department list loads, and lock it in.
  useEffect(() => {
    if (!open || !locked || !departments) return;
    const department = departments.find((d) => d.id === initialDepartmentId);
    if (department && form.getValues("companyId") !== department.companyId) {
      form.setValue("companyId", department.companyId);
    }
  }, [open, locked, departments, initialDepartmentId, form]);

  // Changing company (manual flow only -- locked mode never changes it)
  // invalidates whatever department was picked under the old company.
  const previousCompanyIdRef = useRef(companyId);
  useEffect(() => {
    if (locked) return;
    if (previousCompanyIdRef.current === companyId) return;
    previousCompanyIdRef.current = companyId;
    form.setValue("departmentId", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, locked]);

  const permissionsByModule = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions ?? []) {
      const list = map.get(p.moduleId) ?? [];
      list.push(p);
      map.set(p.moduleId, list);
    }
    return map;
  }, [permissions]);

  const sortedModules = useMemo(() => [...(modules ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [modules]);

  const togglePermission = (id: string) => {
    setCheckedPermissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const goToPermissions = (values: DetailsValues) => {
    setDetails(values);
    setStep(2);
  };

  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!details) return;
    setSubmitting(true);
    try {
      const role = await createRole.mutateAsync({
        name: details.name.trim(),
        description: details.description || undefined,
        isSystemRole: details.type === "system",
        departmentId: details.type === "department" ? details.departmentId : undefined,
      });

      // [Flow 2, step 2] "Use the existing permission-listing and
      // role-permission endpoints." The role's id is only known after
      // create() resolves, so this is a direct call (not the
      // useReplaceRolePermissions(id) hook, which binds its id at hook-
      // call time, before the role exists) -- same endpoint, same
      // full-replace semantics, with the same query invalidation that
      // hook performs on success.
      if (checkedPermissionIds.size > 0) {
        await apiClient.put<void>(`/settings/roles/${role.id}/permissions`, {
          permissionIds: [...checkedPermissionIds],
        });
        queryClient.invalidateQueries({ queryKey: ["settings-roles", role.id, "permissions"] });
      }
      queryClient.invalidateQueries({ queryKey: ["settings-roles"] });

      toast.success("Role created");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step === 1 ? "New Role — Details" : "New Role — Permissions"}</DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Choose the role type and name it."
              : `Grant permissions to "${details?.name}". Grouped by module, with each permission's domain shown.`}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(goToPermissions)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role Type *</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        if (value === "system") {
                          form.setValue("companyId", "");
                          form.setValue("departmentId", "");
                        }
                      }}
                      disabled={locked}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="department">Department Role</SelectItem>
                        {canCreateSystemRole && <SelectItem value="system">System Role</SelectItem>}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              {form.watch("type") === "department" && (
                <>
                  <FormField
                    control={form.control}
                    name="companyId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company *</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={locked || isLoadingCompanies}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select company" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(companies ?? []).map((company) => (
                              <SelectItem key={company.id} value={company.id}>
                                {company.name}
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
                    name="departmentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department *</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={locked || !companyId}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(departments ?? []).map((department: Department) => (
                              <SelectItem key={department.id} value={department.id}>
                                {department.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea rows={3} {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit">Next: Permissions</Button>
              </DialogFooter>
            </form>
          </Form>
        ) : (
          <div className="space-y-6">
            {modulesLoading || permissionsLoading ? (
              <p className="text-sm text-muted-foreground">Loading permissions...</p>
            ) : (
              sortedModules.map((module) => {
                const modulePermissions = sortActions(
                  (permissionsByModule.get(module.id) ?? []).map((p) => p.action),
                ).map((action) => (permissionsByModule.get(module.id) ?? []).find((p) => p.action === action)!);
                if (modulePermissions.length === 0) return null;
                return (
                  <div key={module.id} className="space-y-2">
                    <div className="text-sm font-semibold">{module.name}</div>
                    <div className="flex flex-wrap gap-x-6 gap-y-2">
                      {modulePermissions.map((p) => (
                        <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer">
                          <Checkbox checked={checkedPermissionIds.has(p.id)} onCheckedChange={() => togglePermission(p.id)} />
                          {actionLabel(p.action)}
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            {p.domain}
                          </Badge>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })
            )}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setStep(1)} className="gap-1 mr-auto">
                <ChevronLeft className="w-4 h-4" />
                Back
              </Button>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="button" onClick={handleCreate} disabled={submitting}>
                {submitting ? "Creating..." : "Create Role"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
