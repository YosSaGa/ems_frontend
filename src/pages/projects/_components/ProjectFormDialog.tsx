import { useEffect } from "react";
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
  useCreateProject,
  useUpdateProject,
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  type Project,
} from "@/api/projects.ts";
import { useClients } from "@/api/clients.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import { cn } from "@/lib/utils.ts";

const PRESET_COLORS = [
  "#3366ff",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
];

const schema = z.object({
  name: z.string().min(1, "Required"),
  description: z.string().optional(),
  status: z.enum(PROJECT_STATUSES),
  priority: z.enum(PROJECT_PRIORITIES),
  color: z.string().min(1, "Required"),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  budget: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : Number(v)),
    z.number().min(0).optional()
  ),
  clientId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  name: "",
  description: "",
  status: "planning",
  priority: "medium",
  color: PRESET_COLORS[0],
  startDate: "",
  dueDate: "",
  budget: undefined,
  clientId: "",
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

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
}) {
  const { currentUserId } = useCurrentUser();
  const { data: clients } = useClients();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject(project?.id ?? "");
  const isEditing = !!project;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    if (project) {
      form.reset({
        name: project.name,
        description: project.description ?? "",
        status: project.status,
        priority: project.priority,
        color: project.color,
        startDate: project.startDate ?? "",
        dueDate: project.dueDate ?? "",
        budget: project.budget ? Number(project.budget) : undefined,
        clientId: project.clientId ?? "",
      });
    } else {
      form.reset(DEFAULT_VALUES);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      ...values,
      startDate: values.startDate || undefined,
      dueDate: values.dueDate || undefined,
      clientId: values.clientId || undefined,
    };
    try {
      if (isEditing) {
        await updateProject.mutateAsync(payload);
        toast.success("Project updated");
      } else {
        if (!currentUserId) {
          toast.error(
            "Select a Current User first (sidebar) -- createdBy is required."
          );
          return;
        }
        await createProject.mutateAsync({
          ...payload,
          createdBy: currentUserId,
        });
        toast.success("Project created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Something went wrong"
      );
    }
  };

  const isPending = createProject.isPending || updateProject.isPending;
  const selectedColor = form.watch("color");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl lg:max-w-2xl max-h-[92vh] p-0 gap-0 overflow-hidden flex flex-col">
        {/* Sticky header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="text-xl">
            {isEditing ? "Edit Project" : "New Project"}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {isEditing
              ? "Update project details, timeline, and client assignment."
              : "Create a new project. You can assign a client and set the schedule later if needed."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Details */}
              <FormSection
                title="Details"
                description="Basic information about this project"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Name <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Project name" {...field} />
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
                          placeholder="Optional project description..."
                          className="resize-none"
                          {...field}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </FormSection>

              {/* Classification */}
              <FormSection
                title="Classification"
                description="Status, priority and color used in the UI"
              >
                <div className="grid grid-cols-2 gap-3">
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
                            {PROJECT_STATUSES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s.replace(/_/g, " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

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
                            {PROJECT_PRIORITIES.map((p) => (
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
                </div>

                <FormField
                  control={form.control}
                  name="color"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Color <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {PRESET_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            title={c}
                            className={cn(
                              "w-8 h-8 rounded-full border-2 transition-all",
                              selectedColor === c
                                ? "border-foreground scale-110 shadow-sm"
                                : "border-transparent hover:scale-105"
                            )}
                            style={{ backgroundColor: c }}
                            onClick={() => field.onChange(c)}
                          />
                        ))}
                        <FormControl>
                          <Input
                            className="w-28 font-mono text-sm"
                            placeholder="#3366ff"
                            {...field}
                          />
                        </FormControl>
                      </div>
                      <FormDescription className="text-xs">
                        Used as the accent color for this project in lists and
                        calendars.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </FormSection>

              {/* Client & Timeline */}
              <FormSection
                title="Client & Timeline"
                description="Optional client and project schedule"
              >
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client</FormLabel>
                      <Select
                        value={field.value || ""}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="None — internal project" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {/* ตัวเลือก "ไม่มี client" */}
                          <SelectItem value="">None — internal project</SelectItem>
                          {(clients ?? []).map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-xs">
                        Leave empty for internal projects.
                      </FormDescription>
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
                    name="dueDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </FormSection>

              {/* Budget */}
              <FormSection
                title="Budget"
                description="Optional budget for this project"
              >
                <FormField
                  control={form.control}
                  name="budget"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Budget</FormLabel>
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
              </FormSection>
            </div>

            {/* Sticky footer */}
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
                    : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}