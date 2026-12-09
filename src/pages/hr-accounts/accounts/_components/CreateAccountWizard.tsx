
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, ChevronLeft, ChevronRight, Check } from "lucide-react";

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

import { useCreateUser } from "@/api/users.ts";
import { useDepartments } from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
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

// [HR module creation flows, claude_prompt.txt] Flow 3. "Identity: name,
// first name, last name, department" is the task's literal wording, but
// ems-backend's CreateUserDto has only ONE name field (`name: string`) --
// it splits first/last server-side (UserAccessService.splitName()),
// confirmed by reading the DTO and service directly. Per this task's own
// ground rule ("Only show fields the API actually accepts... do not
// invent fields"), this section shows a single "Full Name" input, not
// separate first/last inputs -- the same resolution the existing
// HrAccountFormDialog.tsx already uses for the same real constraint.
// [Company/department/role rules, claude_prompt.txt] "CreateAccountWizard
// steps become: Company, Account type, Identity, Employment, Login,
// Contact, Roles, Review. Keep the department select where it is today
// (Identity step); show it and require it only for department members,
// hide it for system accounts."
const STEPS = ["Company", "Account Type", "Identity", "Employment", "Login", "Contact", "Roles", "Review"] as const;
type Step = (typeof STEPS)[number];

const ACCOUNT_TYPES = [
  { value: "department", label: "Department Member" },
  { value: "system", label: "System Account" },
] as const;
type AccountType = (typeof ACCOUNT_TYPES)[number]["value"];

const schema = z.object({
  companyId: z.string().trim().min(1, "Company is required"),
  accountType: z.enum(["department", "system"]),
  name: z.string().trim().min(1, "Name is required"),
  // [Company/department/role rules, claude_prompt.txt] "accepts ...
  // departmentId (nullable)" -- required only for a department member;
  // enforced below, not by the field's own base type.
  departmentId: z.string().optional(),

  employeeCode: z.string().optional(),
  employmentType: z.enum(["full_time", "part_time", "contractor", "intern"]).or(z.literal("")),
  startDate: z.string().optional(),

  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  accessScope: z.enum(["field_only", "office_only", "hybrid"]).or(z.literal("")),

  email: z.union([z.literal(""), z.string().email("Invalid email address")]),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.employeeCode && !/^\d+$/.test(data.employeeCode)) {
    ctx.addIssue({ code: "custom", path: ["employeeCode"], message: "Employee code must be a positive number" });
  }
  if (data.accountType === "department" && !data.departmentId) {
    ctx.addIssue({ code: "custom", path: ["departmentId"], message: "Department is required" });
  }
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  companyId: "",
  accountType: "department",
  name: "",
  departmentId: "",
  employeeCode: "",
  employmentType: "",
  startDate: "",
  username: "",
  password: "",
  accessScope: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "",
};

// Which fields belong to each step, for per-step validation (so "Next"
// only blocks on errors that are actually visible on the current step).
const STEP_FIELDS: Record<Step, (keyof FormValues)[]> = {
  Company: ["companyId"],
  "Account Type": ["accountType"],
  Identity: ["name", "departmentId"],
  Employment: ["employeeCode", "employmentType", "startDate"],
  Login: ["username", "password", "accessScope"],
  Contact: ["email", "phone", "address", "city", "country"],
  Roles: [],
  Review: [],
};

export function CreateAccountWizard({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  const createUser = useCreateUser();
  const { data: companies, isLoading: isLoadingCompanies, isError: isCompaniesError } = useCompanies(true);
  const { data: roles, isLoading: isLoadingRoles, isError: isRolesError } = useRoles();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    setShowPassword(false);
    setSelectedRoleIds([]);
    form.reset(DEFAULT_VALUES);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selectedCompanyId = form.watch("companyId");
  const accountType = form.watch("accountType");
  // [Companies -> core migration, claude_prompt.txt] "the department list
  // is filtered by the chosen company" -- same `useDepartments(activeOnly,
  // companyId?)` the Departments list page's own filter already added.
  const { data: departments, isLoading: isLoadingDepartments, isError: isDepartmentsError } = useDepartments(
    true,
    selectedCompanyId || undefined,
  );

  const selectedDepartmentId = form.watch("departmentId");
  const selectedDepartment = useMemo(
    () => (departments ?? []).find((department) => department.id === selectedDepartmentId),
    [departments, selectedDepartmentId],
  );

  // [Company/department/role rules, claude_prompt.txt] "Changing company
  // or account type clears the selected department and roles."
  const previousCompanyIdRef = useRef(selectedCompanyId);
  useEffect(() => {
    if (previousCompanyIdRef.current === selectedCompanyId) return;
    previousCompanyIdRef.current = selectedCompanyId;
    form.setValue("departmentId", "");
    setSelectedRoleIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCompanyId]);

  const previousAccountTypeRef = useRef(accountType);
  useEffect(() => {
    if (previousAccountTypeRef.current === accountType) return;
    previousAccountTypeRef.current = accountType;
    form.setValue("departmentId", "");
    setSelectedRoleIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountType]);

  // [Company/department/role rules, claude_prompt.txt] Rule 4: "Roles
  // offered for an account are exclusive by type: a department member
  // sees only roles of the chosen department; a system account sees only
  // system roles." Unlike before, a department member no longer also
  // sees system roles -- the new mixing rule forbids holding both.
  const availableRoles = useMemo(() => {
    if (accountType === "system") return (roles ?? []).filter((role) => role.isSystemRole);
    if (!selectedDepartment) return [];
    return (roles ?? []).filter((role) => !role.isSystemRole && role.departmentId === selectedDepartment.id);
  }, [roles, accountType, selectedDepartment]);

  const previousDepartmentIdRef = useRef(selectedDepartmentId);
  useEffect(() => {
    if (previousDepartmentIdRef.current === selectedDepartmentId) return;
    previousDepartmentIdRef.current = selectedDepartmentId;
    // Keep only still-available roles for the new department.
    setSelectedRoleIds((current) => current.filter((id) => availableRoles.some((role) => role.id === id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDepartmentId]);

  const step = STEPS[stepIndex];

  const goNext = async () => {
    const fields = STEP_FIELDS[step];
    const valid = fields.length === 0 || (await form.trigger(fields));
    if (!valid) return;
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  };
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  const onSubmit = async (values: FormValues) => {
    // [Company/department/role rules, claude_prompt.txt] Rule 3: "at
    // least one required" -- checked client-side too, not only by the
    // backend's own rejection.
    if (selectedRoleIds.length === 0) {
      toast.error("Select at least one role");
      return;
    }

    try {
      await createUser.mutateAsync({
        companyId: values.companyId,
        departmentId: values.accountType === "department" ? values.departmentId || null : null,
        name: values.name.trim(),
        username: values.username.trim(),
        password: values.password,
        accessScope: values.accessScope || undefined,
        email: values.email || undefined,
        phone: values.phone || undefined,
        address: values.address || undefined,
        city: values.city || undefined,
        country: values.country || undefined,
        employmentType: values.employmentType || undefined,
        startDate: values.startDate || undefined,
        employeeCode: values.employeeCode ? Number(values.employeeCode) : undefined,
        roleIds: selectedRoleIds,
      });
      toast.success("Account created");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Something went wrong");
    }
  };

  const values = form.watch();
  const employmentTypeLabel = EMPLOYMENT_TYPES.find((t) => t.value === values.employmentType)?.label;
  const accessScopeLabel = ACCESS_SCOPES.find((s) => s.value === values.accessScope)?.label;
  const selectedRoleNames = selectedRoleIds
    .map((id) => (roles ?? []).find((r) => r.id === id)?.name)
    .filter((name): name is string => !!name);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Account — {step}</DialogTitle>
          <DialogDescription>
            Step {stepIndex + 1} of {STEPS.length}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-1.5">
          {STEPS.map((s, i) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full ${i <= stepIndex ? "bg-primary" : "bg-muted"}`}
              aria-hidden
            />
          ))}
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {step === "Company" && (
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

            {step === "Account Type" && (
              <FormField
                control={form.control}
                name="accountType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Account Type *</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select account type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ACCOUNT_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {step === "Identity" && (
              <>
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

                {accountType === "department" && (
                  <FormField
                    control={form.control}
                    name="departmentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department *</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={isLoadingDepartments}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select department" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(departments ?? []).map((department) => (
                              <SelectItem key={department.id} value={department.id}>
                                {department.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                        {isDepartmentsError && <p className="text-xs text-destructive">Unable to load departments.</p>}
                      </FormItem>
                    )}
                  />
                )}
              </>
            )}

            {step === "Employment" && (
              <>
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
              </>
            )}

            {step === "Login" && (
              <>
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
                      <FormLabel>Initial Password *</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="At least 8 characters"
                            autoComplete="new-password"
                            className="pr-10"
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="absolute right-0.5 top-0.5 text-muted-foreground"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
              </>
            )}

            {step === "Contact" && (
              <>
                <p className="text-xs text-muted-foreground">All fields in this section are optional.</p>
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
              </>
            )}

            {step === "Roles" && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {accountType === "system"
                    ? "System roles only."
                    : selectedDepartment
                      ? `Roles belonging to "${selectedDepartment.name}" only.`
                      : "Select a department in Identity first."}
                </p>

                {accountType === "department" && selectedDepartment && availableRoles.length === 0 ? (
                  <div className="rounded-md border p-3 text-sm space-y-2">
                    <p className="text-muted-foreground">This department has no roles yet.</p>
                    <Link
                      to={`/hr/roles?departmentId=${selectedDepartment.id}&departmentName=${encodeURIComponent(selectedDepartment.name)}`}
                      className="text-primary underline"
                    >
                      Create a role for {selectedDepartment.name}
                    </Link>
                  </div>
                ) : (
                  <RoleMultiSelect
                    roles={availableRoles}
                    value={selectedRoleIds}
                    onChange={setSelectedRoleIds}
                    isLoading={isLoadingRoles}
                    isError={isRolesError}
                  />
                )}
              </div>
            )}

            {step === "Review" && (
              <div className="space-y-3 text-sm">
                <ReviewRow label="Company" value={companies?.find((c) => c.id === values.companyId)?.name ?? "—"} />
                <ReviewRow label="Full Name" value={values.name} />
                <ReviewRow
                  label="Department"
                  value={accountType === "system" ? "System Account" : selectedDepartment?.name ?? "—"}
                />
                <ReviewRow label="Employee Code" value={values.employeeCode || "—"} />
                <ReviewRow label="Employment Type" value={employmentTypeLabel ?? "—"} />
                <ReviewRow label="Start Date" value={values.startDate || "—"} />
                <ReviewRow label="Username" value={values.username} />
                <ReviewRow label="Password" value={values.password ? "•".repeat(values.password.length) : "—"} />
                <ReviewRow label="Access Scope" value={accessScopeLabel ?? "Not specified"} />
                <ReviewRow label="Email" value={values.email || "—"} />
                <ReviewRow label="Phone" value={values.phone || "—"} />
                <ReviewRow label="Address" value={values.address || "—"} />
                <ReviewRow label="City" value={values.city || "—"} />
                <ReviewRow label="Country" value={values.country || "—"} />
                <ReviewRow label="Roles" value={selectedRoleNames.length > 0 ? selectedRoleNames.join(", ") : "None"} />
              </div>
            )}

            <DialogFooter className="pt-2">
              {stepIndex > 0 && (
                <Button type="button" variant="ghost" onClick={goBack} disabled={createUser.isPending} className="gap-1 mr-auto">
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </Button>
              )}
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createUser.isPending}>
                Cancel
              </Button>
              {step === "Review" ? (
                <Button type="submit" disabled={createUser.isPending} className="gap-1">
                  <Check className="w-4 h-4" />
                  {createUser.isPending ? "Creating..." : "Create Account"}
                </Button>
              ) : (
                <Button type="button" onClick={goNext} className="gap-1">
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b pb-2 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
