import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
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
  FormDescription,
} from "@/components/ui/form.tsx";
import {
  useCreateWorkOrder,
  useUpdateWorkOrder,
  WORK_ORDER_PRIORITIES,
  WORK_ORDER_STATUSES,
  type WorkOrder,
} from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import { IS_UUID } from "@/lib/uuid.ts";
import { cn } from "@/lib/utils.ts";
import { Search, X } from "lucide-react";
import { useTeamMembers } from "@/api/team-members.ts";

// ── Work Nature (ML จาก screenshot) ───────────────────────────────────────
// ค่าเหล่านี้เข้ากับ operations.work_order_type ปัจจุบันใน DB
const WORK_NATURES = [
  "service",
  "repair",
  "installation", // แสดงเป็น "New Installation"
  "rebuild",
  "additional_work",
] as const;

const WORK_NATURE_LABELS: Record<(typeof WORK_NATURES)[number], string> = {
  service: "Service",
  repair: "Repair",
  installation: "New Installation",
  rebuild: "Rebuild",
  additional_work: "Additional Work",
};

// ── Job Type (operations.job_system) ──────────────────────────────────────
const JOB_SYSTEMS = [
  "others",
  "electrical_electronic",
  "generator_power",
  "water_maker",
  "plumbing",
  "cooling",
  "cleaning",
  "engine_room_pumps_auxiliary",
] as const;

const JOB_SYSTEM_LABELS: Record<(typeof JOB_SYSTEMS)[number], string> = {
  others: "Others",
  electrical_electronic: "Electrical/Electronic",
  generator_power: "Generator/Power",
  water_maker: "Water Maker",
  plumbing: "Plumbing",
  cooling: "Cooling",
  cleaning: "Cleaning",
  engine_room_pumps_auxiliary: "Engine Room/Pumps/Auxiliary",
};

const optionalUuid = z
  .string()
  .refine((v) => v === "" || IS_UUID.test(v), "Must be a valid UUID")
  .optional();
const optionalNumber = z.preprocess(
  (v) => (v === "" || v === undefined ? undefined : Number(v)),
  z.number().optional()
);
const optionalDate = z.string().optional();

const schema = z
  .object({
    number: z.string().min(1, "Required"),
    title: z.string().min(1, "Required"),
    description: z.string().optional(),
    type: z.enum(WORK_NATURES),
    jobSystem: z.enum(JOB_SYSTEMS).optional(),
    priority: z.enum(WORK_ORDER_PRIORITIES),
    status: z.enum(WORK_ORDER_STATUSES),
    assetId: optionalUuid,
    projectId: z.string().min(1, "A Work Order must belong to a Project"),
    technicianIds: z.array(z.string()),
    scheduleStart: z.string().min(1, "Required"),
    scheduleEnd: z.string().min(1, "Required"),
    billable: z.boolean(),
    completedDate: optionalDate,
    estimatedHours: optionalNumber,
    actualHours: optionalNumber,
    estimatedCost: optionalNumber,
    notes: z.string().optional(),
  })
  .refine((data) => data.scheduleEnd >= data.scheduleStart, {
    message: "Schedule end must not be before schedule start",
    path: ["scheduleEnd"],
  });

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  number: "",
  title: "",
  description: "",
  type: "service",
  jobSystem: undefined,
  priority: "medium",
  status: "open",
  assetId: "",
  projectId: "",
  technicianIds: [],
  scheduleStart: "",
  scheduleEnd: "",
  billable: false,
  completedDate: "",
  estimatedHours: undefined,
  actualHours: undefined,
  estimatedCost: undefined,
  notes: "",
};

function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border bg-card/50 p-4 sm:p-5 space-y-4",
        className
      )}
    >
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

/** Searchable multi-select สำหรับช่าง */
function TechnicianSearchSelect({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const { data: teamMembers = [], isLoading } = useTeamMembers();

  const selected = useMemo(
    () => teamMembers.filter((m) => value.includes(m.id)),
    [teamMembers, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teamMembers
      .filter((m) => !value.includes(m.id))
      .filter((m) => !q || m.name.toLowerCase().includes(q));
  }, [teamMembers, value, query]);

  const add = (id: string) => {
    onChange([...value, id]);
    setQuery("");
  };

  const remove = (id: string) => {
    onChange(value.filter((v) => v !== id));
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 150)}
          placeholder={
            isLoading ? "Loading technicians..." : "Search and add technicians..."
          }
          disabled={disabled || isLoading}
          className="pl-9"
        />

        {isOpen && !isLoading && (
          <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover text-popover-foreground shadow-md max-h-60 overflow-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                {query ? "No technician found." : "Type to search..."}
              </div>
            ) : (
              <ul className="py-1">
                {filtered.map((member) => (
                  <li key={member.id}>
                    <button
                      type="button"
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground transition-colors"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        add(member.id);
                      }}
                    >
                      <span className="truncate">{member.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="rounded-lg border overflow-hidden">
        {selected.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            No technicians selected
          </div>
        ) : (
          <ul className="divide-y">
            {selected.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/40 transition-colors"
              >
                <p className="text-sm font-medium truncate">{member.name}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => remove(member.id)}
                  disabled={disabled}
                >
                  <X className="h-4 w-4" />
                  <span className="sr-only">Remove {member.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {selected.length} technician{selected.length > 1 ? "s" : ""} selected
        </p>
      )}
    </div>
  );
}

export function WorkOrderFormDialog({
  open,
  onOpenChange,
  workOrder,
  presetProjectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workOrder?: WorkOrder | null;
  presetProjectId?: string;
}) {
  const { currentUserId } = useCurrentUser();
  const { data: projects } = useProjects();
  const createWorkOrder = useCreateWorkOrder();
  const updateWorkOrder = useUpdateWorkOrder(workOrder?.id ?? "");
  const isEditing = !!workOrder;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const selectedProjectId = form.watch("projectId");
  const selectedProject = useMemo(
    () => projects?.find((p) => p.id === selectedProjectId),
    [projects, selectedProjectId]
  );

  useEffect(() => {
    if (!open) return;
    if (workOrder) {
      form.reset({
        number: workOrder.number,
        title: workOrder.title,
        description: workOrder.description ?? "",
        // ถ้า type เก่า (maintenance / inspection / other) ไม่อยู่ใน WORK_NATURES
        // ให้ fallback เป็น "service"
        type: (WORK_NATURES as readonly string[]).includes(workOrder.type)
          ? (workOrder.type as FormValues["type"])
          : "service",
        jobSystem: workOrder.jobSystem ?? undefined,
        priority: workOrder.priority,
        status: workOrder.status,
        assetId: workOrder.assetId ?? "",
        projectId: workOrder.projectId,
        technicianIds: workOrder.technicians.map((t) => t.id),
        scheduleStart: workOrder.scheduleStart,
        scheduleEnd: workOrder.scheduleEnd,
        billable: workOrder.billable,
        completedDate: workOrder.completedDate ?? "",
        estimatedHours: workOrder.estimatedHours
          ? Number(workOrder.estimatedHours)
          : undefined,
        actualHours: workOrder.actualHours
          ? Number(workOrder.actualHours)
          : undefined,
        estimatedCost: workOrder.estimatedCost
          ? Number(workOrder.estimatedCost)
          : undefined,
        notes: workOrder.notes ?? "",
      });
    } else {
      const presetProject = presetProjectId
        ? projects?.find((p) => p.id === presetProjectId)
        : undefined;
      form.reset({
        ...DEFAULT_VALUES,
        projectId: presetProjectId ?? "",
        scheduleStart: presetProject?.startDate ?? "",
        scheduleEnd: presetProject?.dueDate ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, workOrder, presetProjectId, projects]);

  const handleProjectChange = (projectId: string) => {
    form.setValue("projectId", projectId, { shouldValidate: true });
    if (isEditing) return;
    const project = projects?.find((p) => p.id === projectId);
    if (!project) return;
    if (!form.getValues("scheduleStart") && project.startDate) {
      form.setValue("scheduleStart", project.startDate);
    }
    if (!form.getValues("scheduleEnd") && project.dueDate) {
      form.setValue("scheduleEnd", project.dueDate);
    }
  };

  const onSubmit = async (values: FormValues) => {
    const payload = {
      ...values,
      assetId: values.assetId || undefined,
      jobSystem: values.jobSystem || undefined,
      completedDate: values.completedDate || undefined,
    };
    try {
      if (isEditing) {
        await updateWorkOrder.mutateAsync(payload);
        toast.success("Work order updated");
      } else {
        if (!currentUserId) {
          toast.error(
            "Select a Current User first (sidebar) -- createdBy is required."
          );
          return;
        }
        await createWorkOrder.mutateAsync({
          ...payload,
          createdBy: currentUserId,
        });
        toast.success("Work order created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Something went wrong"
      );
    }
  };

  const isPending = createWorkOrder.isPending || updateWorkOrder.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl lg:max-w-[1040px] max-h-[92vh] p-0 gap-0 overflow-hidden flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="text-xl">
            {isEditing ? "Edit Work Order" : "New Work Order"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {isEditing
              ? "Update the details, schedule, and assignment of this work order."
              : "Create a new work order under a project. Schedule will be prefilled from the project when possible."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* ── LEFT ── */}
                <div className="space-y-5">
                  <FormSection
                    title="Details"
                    description="Basic identification of this work order"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="number"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Number <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="WO-0001"
                                className="font-mono"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Work Nature = ML */}
                      <FormField
                        control={form.control}
                        name="type"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              ML{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder="Select nature" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {WORK_NATURES.map((t) => (
                                  <SelectItem key={t} value={t}>
                                    {WORK_NATURE_LABELS[t]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Job Type */}
                    <FormField
                      control={form.control}
                      name="jobSystem"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Job Type</FormLabel>
                          <Select
                            value={field.value ?? ""}
                            onValueChange={(v) =>
                              field.onChange(v === "" ? undefined : v)
                            }
                          >
                            <FormControl>
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select job type (optional)" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {JOB_SYSTEMS.map((s) => (
                                <SelectItem key={s} value={s}>
                                  {JOB_SYSTEM_LABELS[s]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormDescription className="text-xs">
                            Equipment / system category (Electrical, Generator,
                            Water Maker, …)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Title <span className="text-destructive">*</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Short summary of the work"
                              {...field}
                            />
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
                            <Textarea
                              rows={3}
                              placeholder="Optional longer description..."
                              className="resize-none"
                              {...field}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </FormSection>

                  <FormSection
                    title="Assigned Technicians"
                    description="Search and select the people responsible for this work order"
                  >
                    <FormField
                      control={form.control}
                      name="technicianIds"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Technicians</FormLabel>
                          <FormControl>
                            <TechnicianSearchSelect
                              value={field.value}
                              onChange={field.onChange}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </FormSection>
                </div>

                {/* ── RIGHT ── */}
                <div className="space-y-5">
                  <FormSection
                    title="Classification & Schedule"
                    description="Priority, status, project and timeline"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full capitalize">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {WORK_ORDER_PRIORITIES.map((p) => (
                                  <SelectItem
                                    key={p}
                                    value={p}
                                    className="capitalize"
                                  >
                                    {p}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Status</FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {WORK_ORDER_STATUSES.map((s) => (
                                  <SelectItem key={s} value={s}>
                                    {s.replace(/_/g, " ")}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="projectId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Project <span className="text-destructive">*</span>
                          </FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={handleProjectChange}
                            disabled={!isEditing && !!presetProjectId}
                          >
                            <FormControl>
                              <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select a project" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {(projects ?? []).map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!isEditing && presetProjectId && (
                            <FormDescription className="text-xs">
                              Locked because you opened this from the project
                              page.
                            </FormDescription>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="scheduleStart"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Schedule Start{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="date"
                                min={selectedProject?.startDate ?? undefined}
                                {...field}
                              />
                            </FormControl>
                            {selectedProject?.startDate && (
                              <FormDescription className="text-xs">
                                Cannot be before project start (
                                {selectedProject.startDate})
                              </FormDescription>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="scheduleEnd"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              Schedule End{" "}
                              <span className="text-destructive">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            {selectedProject?.dueDate && (
                              <FormDescription className="text-xs">
                                May extend past project end (
                                {selectedProject.dueDate})
                              </FormDescription>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 items-end">
                      <FormField
                        control={form.control}
                        name="billable"
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center gap-2.5 h-9">
                              <Checkbox
                                id="billable"
                                checked={field.value}
                                onCheckedChange={(v) =>
                                  field.onChange(v === true)
                                }
                              />
                              <label
                                htmlFor="billable"
                                className="text-sm font-medium leading-none cursor-pointer select-none"
                              >
                                Billable
                              </label>
                            </div>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="completedDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Completed Date</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </FormSection>

                  <FormSection
                    title="Cost & Hours"
                    description="Estimates and actuals"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="estimatedHours"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Estimated Hours</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min={0}
                                step="0.01"
                                placeholder="0.00"
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="actualHours"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Actual Hours</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min={0}
                                step="0.01"
                                placeholder="0.00"
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="estimatedCost"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Estimated Cost</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min={0}
                                step="0.01"
                                placeholder="0.00"
                                {...field}
                                value={field.value ?? ""}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      {isEditing && (
                        <FormItem>
                          <FormLabel>Actual Cost</FormLabel>
                          <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                            {workOrder?.actualCost
                              ? Number(workOrder.actualCost).toFixed(2)
                              : "—"}
                            <span className="ml-1.5 text-xs opacity-70">
                              (from job parts)
                            </span>
                          </div>
                        </FormItem>
                      )}
                    </div>
                  </FormSection>
                </div>
              </div>

              <FormSection
                title="Notes"
                description="Additional free-text notes"
              >
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Textarea
                          rows={3}
                          placeholder="Any extra information..."
                          className="resize-none"
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </FormSection>
            </div>

            <DialogFooter className="px-6 py-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shrink-0">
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
                disabled={isPending}
                className="min-w-[140px]"
              >
                {isPending
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Work Order"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}