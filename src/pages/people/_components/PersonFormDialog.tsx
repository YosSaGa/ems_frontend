
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";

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
import { Label } from "@/components/ui/label.tsx";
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
import { RoleMultiSelect } from "@/components/shared/RoleMultiSelect.tsx";
import { TransferDepartmentDialog } from "./TransferDepartmentDialog.tsx";

import {
  useCreateUser,
  useUpdateUser,
  useUserDetails,
  type User,
} from "@/api/users.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { useRoles } from "@/api/roles.ts";
import { ApiError } from "@/api/client.ts";

const NO_ACCESS_SCOPE = "__none__";
const SYSTEM_ROLE_GROUP = "__system__";

const ACCESS_SCOPES = [
  { value: "field_only", label: "Field Only" },
  { value: "office_only", label: "Office Only" },
  { value: "hybrid", label: "Hybrid" },
] as const;

function buildSchema(isEditing: boolean) {
  return z
    .object({
      firstName: z.string().trim().min(1, "First name is required"),
      lastName: z.string().trim().min(1, "Last name is required"),
      email: z.union([
        z.literal(""),
        z.string().email("Invalid email address"),
      ]),
      phone: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      country: z.string().optional(),
      username: z.string().trim().min(1, "Username is required"),
      password: z.string().optional(),
      isActive: z.boolean(),
      department: z.string().min(1, "Department is required"),
      // [Company/department/role rules, claude_prompt.txt] Part 4: "when
      // 'System' is chosen, collect a company." Required only for that
      // path -- enforced below, not by the field's own base type.
      companyId: z.string().optional(),
      accessScope: z
        .enum(["field_only", "office_only", "hybrid"])
        .or(z.literal("")),
    })
    .superRefine((data, ctx) => {
      if (!isEditing && (!data.password || data.password.length < 8)) {
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "Password must be at least 8 characters",
        });
      }

      if (isEditing && data.password && data.password.length < 8) {
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "Password must be at least 8 characters",
        });
      }

      if (!isEditing && data.department === SYSTEM_ROLE_GROUP && !data.companyId) {
        ctx.addIssue({ code: "custom", path: ["companyId"], message: "Company is required" });
      }
    });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

const DEFAULT_VALUES: FormValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "",
  username: "",
  password: "",
  isActive: true,
  department: "",
  companyId: "",
  accessScope: "hybrid",
};

export function UserFormDialog({
  open,
  onOpenChange,
  userId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: string | null;
}) {
  const isEditing = !!userId;

  const [showPassword, setShowPassword] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [transferOpen, setTransferOpen] = useState(false);

  const createUser = useCreateUser();
  const updateUser = useUpdateUser(userId ?? "");

  const {
    data: userDetails,
    isLoading: isLoadingUser,
    isError: isUserError,
  } = useUserDetails(userId ?? "");

  const {
    data: departments,
    isLoading: isLoadingDepartments,
    isError: isDepartmentsError,
  } = useDepartments();

  const { data: companies, isLoading: isLoadingCompanies, isError: isCompaniesError } = useCompanies(true);

  const {
    data: roles,
    isLoading: isLoadingRoles,
    isError: isRolesError,
  } = useRoles();

  const schema = useMemo(() => buildSchema(isEditing), [isEditing]);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const selectedDepartmentCode = form.watch("department");

  const selectedDepartment = useMemo(
    () =>
      (departments ?? []).find(
        (department) => department.code === selectedDepartmentCode,
      ),
    [departments, selectedDepartmentCode],
  );

  // The Department dropdown also controls which roles are available.
  const availableRoles = useMemo(() => {
    if (selectedDepartmentCode === SYSTEM_ROLE_GROUP) {
      return (roles ?? []).filter((role) => role.isSystemRole);
    }

    if (selectedDepartment) {
      return (roles ?? []).filter(
        (role) =>
          !role.isSystemRole &&
          role.departmentId === selectedDepartment.id,
      );
    }

    return [];
  }, [roles, selectedDepartmentCode, selectedDepartment]);

  const canSelectRoles =
    selectedDepartmentCode === SYSTEM_ROLE_GROUP ||
    !!selectedDepartment;

  // The user's current department, resolved for the read-only Edit-mode
  // display and for the "current department" label the Transfer dialog
  // shows -- distinct from `selectedDepartment` above, which tracks the
  // form's (only-editable-while-creating) department field.
  const currentUserDepartment = useMemo(
    () =>
      (departments ?? []).find(
        (department) => department.id === userDetails?.departmentId,
      ),
    [departments, userDetails?.departmentId],
  );

  // TransferDepartmentDialog takes the lighter list-row `User` shape;
  // UserDetails (from useUserDetails) differs only in nullability on a
  // couple of fields, so adapt rather than reusing the fetched object
  // directly.
  const transferUser: User | null = userDetails
    ? {
        id: userDetails.id,
        companyId: userDetails.companyId,
        departmentId: userDetails.departmentId,
        isActive: userDetails.isActive,
        accessScope: userDetails.accessScope,
        createdAt: userDetails.createdAt,
        updatedAt: userDetails.updatedAt,
        name:
          `${userDetails.firstName ?? ""} ${userDetails.lastName ?? ""}`.trim() ||
          null,
        firstName: userDetails.firstName,
        lastName: userDetails.lastName,
        email: userDetails.email,
      }
    : null;

  const handleDepartmentChange = (newDepartment: string) => {
    form.setValue("department", newDepartment, {
      shouldDirty: true,
      shouldValidate: true,
    });

    // Changing Department/System clears previously selected roles.
    setSelectedRoleIds([]);
  };

  // claude_prompt.txt ("Prevent Unsaved Edit User Data from Being Lost
  // After Transfer"): this effect used to re-run -- and call form.reset(),
  // wiping any unsaved edits -- on every change of `userDetails`/
  // `departments`, including a background refetch triggered by an
  // unrelated invalidation (a Department transfer's onSuccess invalidates
  // ["users"], which covers useUserDetails's own query key by prefix
  // match). The form should populate exactly once per dialog session --
  // when it first opens for a given target (an existing user's id, or
  // Create) -- and never again until that target actually changes or the
  // dialog is closed and reopened. `initializedForRef` is that one-shot
  // guard; it is not form state and triggers no re-render, only gates
  // this effect's own side effect.
  const initializedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      // Closed -- the next open (same user or a different one) must
      // populate fresh, not reuse whatever was left over.
      initializedForRef.current = null;
      return;
    }

    // `userId` is undefined while creating; normalize so "no user yet"
    // and "editing user X" are each a stable, comparable identity.
    const target = userId ?? "__create__";

    if (initializedForRef.current === target) {
      // Already populated for this exact target this session -- this
      // run was triggered by a background refetch (e.g. the Department
      // transfer's query invalidation), not a fresh open or a switch to
      // a different user. Department's own display (`currentUserDepartment`
      // below) is derived straight from `userDetails`/`departments` and
      // updates on its own without touching form state at all, so there
      // is nothing left to reset here.
      return;
    }

    setShowPassword(false);
    setSelectedRoleIds([]);

    if (!isEditing) {
      form.reset(DEFAULT_VALUES);
      initializedForRef.current = target;
      return;
    }

    // Wait for the real fetch -- this same effect re-runs once it
    // arrives, and `initializedForRef` is still unset, so it proceeds.
    if (!userDetails) return;

    form.reset({
      firstName: userDetails.firstName ?? "",
      lastName: userDetails.lastName ?? "",
      email: userDetails.email ?? "",
      phone: userDetails.phone ?? "",
      address: userDetails.address ?? "",
      city: userDetails.city ?? "",
      country: userDetails.country ?? "",
      username: userDetails.username ?? "",
      password: "",
      isActive: userDetails.isActive,
      // Department is no longer edited through this form (Transfer
      // Department is now the only path) -- this value is never
      // rendered or submitted, just present because the shared schema
      // still types the field. Kept inert rather than reworking the
      // schema into edit/create variants for one unused field.
      department: SYSTEM_ROLE_GROUP,
      accessScope: userDetails.accessScope ?? "",
    });
    initializedForRef.current = target;
  }, [open, isEditing, userId, userDetails, form]);

  const onSubmit = async (values: FormValues) => {
    const name = `${values.firstName} ${values.lastName}`.trim();

    const commonFields = {
      name,
      username: values.username.trim(),
      email: values.email || undefined,
      phone: values.phone || undefined,
      isActive: values.isActive,
      accessScope: values.accessScope || undefined,
      address: values.address || undefined,
      city: values.city || undefined,
      country: values.country || undefined,
    };

    try {
      if (!isEditing) {
        // [Company/department/role rules, claude_prompt.txt] Part 4:
        // "require at least one role" for either path.
        if (selectedRoleIds.length === 0) {
          toast.error("Select at least one role");
          return;
        }

        // System is a UI-only option -- omit department entirely for it,
        // and send companyId instead (required for an account with no
        // department).
        const isSystem = values.department === SYSTEM_ROLE_GROUP;

        await createUser.mutateAsync({
          ...commonFields,
          department: isSystem ? undefined : values.department,
          companyId: isSystem ? values.companyId : undefined,
          password: values.password ?? "",
          roleIds: selectedRoleIds,
        });

        toast.success("User created");
      } else {
        // Department changes go exclusively through the Transfer
        // Department workflow -- never through this update payload.
        await updateUser.mutateAsync({
          ...commonFields,
          ...(values.password ? { password: values.password } : {}),
        });

        toast.success("User updated");
      }

      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        toast.error(error.message);
      } else {
        toast.error("Something went wrong");
      }
    }
  };

  const isPending = createUser.isPending || updateUser.isPending;
  const isLoading = isEditing && (isLoadingUser || isLoadingDepartments);
  const loadError = isEditing && (isUserError || isDepartmentsError);

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit User" : "Create User"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update this user's profile and account information."
              : "Create a user account and complete their profile."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Loading user information...
          </div>
        ) : loadError ? (
          <div className="py-8 text-center text-sm text-destructive">
            Unable to load user information. Please try again.
          </div>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-5"
            >
              {/* Basic Information */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">
                  Basic Information
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="First name"
                            autoComplete="given-name"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Last name"
                            autoComplete="family-name"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="name@company.com"
                          autoComplete="email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input
                          type="tel"
                          placeholder="Phone number"
                          autoComplete="tel"
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input placeholder="Address" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City</FormLabel>
                        <FormControl>
                          <Input placeholder="City" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <FormControl>
                          <Input placeholder="Country" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </section>

              {/* Account Information */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">
                  Account Information
                </h3>

                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Login username"
                          autoComplete="username"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {isEditing ? "New Password" : "Password *"}
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder={
                              isEditing
                                ? "Leave blank to keep current password"
                                : "At least 8 characters"
                            }
                            autoComplete="new-password"
                            className="pr-10"
                            {...field}
                          />

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="absolute right-0.5 top-0.5 text-muted-foreground"
                            onClick={() =>
                              setShowPassword((value) => !value)
                            }
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                          >
                            {showPassword ? (
                              <EyeOff className="size-4" />
                            ) : (
                              <Eye className="size-4" />
                            )}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                      {isEditing && (
                        <p className="text-xs text-muted-foreground">
                          Leave blank if you do not want to change the password.
                        </p>
                      )}
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account Status</FormLabel>
                      <Select
                        value={field.value ? "active" : "inactive"}
                        onValueChange={(value) =>
                          field.onChange(value === "active")
                        }
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </section>

              {/* Organization */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">
                  Organization
                </h3>

                {isEditing ? (
                  // claude_prompt.txt ("Fix Edit User Department
                  // Workflow"): Edit mode shows no Department selection
                  // control at all -- not even a disabled one. This is
                  // plain display text, not a FormField -- it reads
                  // `currentUserDepartment` (derived straight from
                  // `userDetails`/`departments`) rather than form state,
                  // so it reflects a completed transfer immediately on
                  // its own, with nothing for the reset effect above to
                  // do and nothing here to go stale. Transfer Department
                  // is the only way to change it.
                  <div className="space-y-2">
                    <Label>Department</Label>
                    <p className="text-sm">
                      {currentUserDepartment?.name ?? "System"}
                    </p>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setTransferOpen(true)}
                      disabled={isPending}
                    >
                      Transfer Department
                    </Button>
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department *</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={handleDepartmentChange}
                          disabled={isLoadingDepartments}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            <SelectItem value={SYSTEM_ROLE_GROUP}>
                              System
                            </SelectItem>

                            {(departments ?? []).map((department) => (
                              <SelectItem
                                key={department.id}
                                value={department.code}
                                disabled={!department.isActive}
                              >
                                {department.name}
                                {!department.isActive && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    (Inactive)
                                  </span>
                                )}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {!isEditing && selectedDepartmentCode === SYSTEM_ROLE_GROUP && (
                  <FormField
                    control={form.control}
                    name="companyId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company *</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={isLoadingCompanies}>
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
                        {isCompaniesError && <p className="text-xs text-destructive">Unable to load companies.</p>}
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="accessScope"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Access Scope</FormLabel>
                      <Select
                        value={field.value || NO_ACCESS_SCOPE}
                        onValueChange={(value) =>
                          field.onChange(
                            value === NO_ACCESS_SCOPE ? "" : value,
                          )
                        }
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select access scope" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_ACCESS_SCOPE}>
                            Not specified
                          </SelectItem>
                          {ACCESS_SCOPES.map((scope) => (
                            <SelectItem
                              key={scope.value}
                              value={scope.value}
                            >
                              {scope.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </section>

              {/* Assign Roles - Create Only */}
              {!isEditing && (
                <section className="space-y-3 rounded-lg border p-4">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Assign Roles
                  </h3>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Roles</label>

                    <RoleMultiSelect
                      roles={availableRoles}
                      value={selectedRoleIds}
                      onChange={setSelectedRoleIds}
                      disabled={!canSelectRoles}
                      disabledPlaceholder="Select a department first"
                      isLoading={isLoadingRoles}
                      isError={isRolesError}
                    />
                  </div>
                </section>
              )}

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={
                    isPending ||
                    isLoading ||
                    (!isEditing && (isLoadingRoles || isRolesError))
                  }
                >
                  {isPending
                    ? "Saving..."
                    : isEditing
                      ? "Save Changes"
                      : "Create User"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>

    {isEditing && (
      <TransferDepartmentDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        user={transferUser}
        currentDepartmentName={currentUserDepartment?.name}
      />
    )}
    </>
  );
}
