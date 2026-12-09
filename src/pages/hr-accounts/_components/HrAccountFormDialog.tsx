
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

import {
  useCreateUser,
  useUpdateUser,
  useUserDetails,
} from "@/api/users.ts";
import { useDepartments } from "@/api/departments.ts";
import { useRoles } from "@/api/roles.ts";
import { ApiError } from "@/api/client.ts";

const NO_ACCESS_SCOPE = "__none__";
const NO_EMPLOYMENT_TYPE = "__none__";

const ACCESS_SCOPES = [
  { value: "field_only", label: "Field Only" },
  { value: "office_only", label: "Office Only" },
  { value: "hybrid", label: "Hybrid" },
] as const;

const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full Time" },
  { value: "part_time", label: "Part Time" },
  { value: "contractor", label: "Contractor" },
  { value: "intern", label: "Intern" },
] as const;

function buildSchema(isEditing: boolean) {
  return z
    .object({
      name: z.string().trim().min(1, "Name is required"),
      email: z.union([z.literal(""), z.string().email("Invalid email address")]),
      phone: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      country: z.string().optional(),
      username: z.string().trim().min(1, "Username is required"),
      password: z.string().optional(),
      isActive: z.boolean(),
      department: z.string().optional(),
      accessScope: z.enum(["field_only", "office_only", "hybrid"]).or(z.literal("")),
      employmentType: z.enum(["full_time", "part_time", "contractor", "intern"]).or(z.literal("")),
      startDate: z.string().optional(),
      employeeCode: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (!isEditing) {
        if (!data.password || data.password.length < 8) {
          ctx.addIssue({ code: "custom", path: ["password"], message: "Password must be at least 8 characters" });
        }
        if (!data.department) {
          ctx.addIssue({ code: "custom", path: ["department"], message: "Department is required" });
        }
      } else if (data.password && data.password.length < 8) {
        ctx.addIssue({ code: "custom", path: ["password"], message: "Password must be at least 8 characters" });
      }

      if (data.employeeCode && !/^\d+$/.test(data.employeeCode)) {
        ctx.addIssue({ code: "custom", path: ["employeeCode"], message: "Employee code must be a positive number" });
      }
    });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

const DEFAULT_VALUES: FormValues = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "",
  username: "",
  password: "",
  isActive: true,
  department: "",
  accessScope: "",
  employmentType: "",
  startDate: "",
  employeeCode: "",
};

export function HrAccountFormDialog({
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
  } = useDepartments(true);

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
    () => (departments ?? []).find((department) => department.code === selectedDepartmentCode),
    [departments, selectedDepartmentCode],
  );

  // Create-only: which roles can be assigned depends on the department
  // just picked above (system roles are always available).
  const availableRoles = useMemo(() => {
    if (!selectedDepartment) return (roles ?? []).filter((role) => role.isSystemRole);
    return (roles ?? []).filter(
      (role) => role.isSystemRole || role.departmentId === selectedDepartment.id,
    );
  }, [roles, selectedDepartment]);

  const initializedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initializedForRef.current = null;
      return;
    }

    const target = userId ?? "__create__";
    if (initializedForRef.current === target) return;

    setShowPassword(false);
    setSelectedRoleIds([]);

    if (!isEditing) {
      form.reset(DEFAULT_VALUES);
      initializedForRef.current = target;
      return;
    }

    if (!userDetails) return;

    const fullName = `${userDetails.firstName ?? ""} ${userDetails.lastName ?? ""}`.trim();

    form.reset({
      name: fullName,
      email: userDetails.email ?? "",
      phone: userDetails.phone ?? "",
      address: userDetails.address ?? "",
      city: userDetails.city ?? "",
      country: userDetails.country ?? "",
      username: userDetails.username ?? "",
      password: "",
      isActive: userDetails.isActive,
      department: "",
      accessScope: userDetails.accessScope ?? "",
      employmentType: "",
      startDate: "",
      employeeCode: "",
    });
    initializedForRef.current = target;
  }, [open, isEditing, userId, userDetails, form]);

  const onSubmit = async (values: FormValues) => {
    const common = {
      name: values.name.trim(),
      username: values.username.trim(),
      email: values.email || undefined,
      phone: values.phone || undefined,
      isActive: values.isActive,
      accessScope: values.accessScope || undefined,
      address: values.address || undefined,
      city: values.city || undefined,
      country: values.country || undefined,
      employmentType: values.employmentType || undefined,
      startDate: values.startDate || undefined,
      employeeCode: values.employeeCode ? Number(values.employeeCode) : undefined,
    };

    try {
      if (!isEditing) {
        await createUser.mutateAsync({
          ...common,
          password: values.password ?? "",
          department: values.department,
          roleIds: selectedRoleIds,
        });

        toast.success("Account created");
      } else {
        await updateUser.mutateAsync({
          ...common,
          ...(values.password ? { password: values.password } : {}),
        });

        toast.success("Account updated");
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Something went wrong");
    }
  };

  const isPending = createUser.isPending || updateUser.isPending;
  const isLoading = isEditing && isLoadingUser;
  const loadError = isEditing && isUserError;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Account" : "Create Account"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update this person's details and login account."
              : "Create a login account and complete the person's details."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading account information...</div>
        ) : loadError ? (
          <div className="py-8 text-center text-sm text-destructive">
            Unable to load account information. Please try again.
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              {/* Person Details */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Person Details</h3>

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Full name" autoComplete="name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="name@company.com" autoComplete="email" {...field} />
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
                        <Input type="tel" placeholder="Phone number" autoComplete="tel" {...field} />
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

              {/* Login Account */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Login Account</h3>

                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username *</FormLabel>
                      <FormControl>
                        <Input placeholder="Login username" autoComplete="username" {...field} />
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
                      <FormLabel>{isEditing ? "New Password" : "Password *"}</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder={isEditing ? "Leave blank to keep current password" : "At least 8 characters"}
                            autoComplete="new-password"
                            className="pr-10"
                            {...field}
                          />

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="absolute right-0.5 top-0.5 text-muted-foreground"
                            onClick={() => setShowPassword((value) => !value)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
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
                      <Select value={field.value ? "active" : "inactive"} onValueChange={(value) => field.onChange(value === "active")}>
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

              {/* Department -- create only; edit uses Change Department */}
              {!isEditing && (
                <section className="space-y-4 rounded-lg border p-4">
                  <h3 className="text-sm font-medium text-muted-foreground">Department</h3>

                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department *</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            setSelectedRoleIds([]);
                          }}
                          disabled={isLoadingDepartments}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>

                          <SelectContent>
                            {(departments ?? []).map((department) => (
                              <SelectItem key={department.id} value={department.code}>
                                {department.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                        {isDepartmentsError && (
                          <p className="text-xs text-destructive">Unable to load departments.</p>
                        )}
                      </FormItem>
                    )}
                  />
                </section>
              )}

              {/* Employment Details */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Employment Details</h3>

                <FormField
                  control={form.control}
                  name="employmentType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employment Type</FormLabel>
                      <Select
                        value={field.value || NO_EMPLOYMENT_TYPE}
                        onValueChange={(value) => field.onChange(value === NO_EMPLOYMENT_TYPE ? "" : value)}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select employment type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_EMPLOYMENT_TYPE}>Not specified</SelectItem>
                          {EMPLOYMENT_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="employeeCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employee Code</FormLabel>
                        <FormControl>
                          <Input type="text" inputMode="numeric" placeholder="e.g. 1024" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>

              {/* Access Scope */}
              <section className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Access</h3>

                <FormField
                  control={form.control}
                  name="accessScope"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Access Scope</FormLabel>
                      <Select
                        value={field.value || NO_ACCESS_SCOPE}
                        onValueChange={(value) => field.onChange(value === NO_ACCESS_SCOPE ? "" : value)}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select access scope" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={NO_ACCESS_SCOPE}>Not specified</SelectItem>
                          {ACCESS_SCOPES.map((scope) => (
                            <SelectItem key={scope.value} value={scope.value}>
                              {scope.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </section>

              {/* Assign Roles -- create only; edit uses the Roles action */}
              {!isEditing && (
                <section className="space-y-3 rounded-lg border p-4">
                  <h3 className="text-sm font-medium text-muted-foreground">Assign Roles</h3>

                  <RoleMultiSelect
                    roles={availableRoles}
                    value={selectedRoleIds}
                    onChange={setSelectedRoleIds}
                    isLoading={isLoadingRoles}
                    isError={isRolesError}
                  />
                </section>
              )}

              <DialogFooter className="pt-2">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                  Cancel
                </Button>

                <Button type="submit" disabled={isPending || isLoading}>
                  {isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Account"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
