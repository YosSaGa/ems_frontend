import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import {
  useCreateScheduledJob,
  useUpdateScheduledJob,
  SCHEDULED_JOB_PRIORITIES,
  SCHEDULED_JOB_STATUSES,
  type ScheduledJob,
} from "@/api/scheduled-jobs.ts";
import { useProjects } from "@/api/projects.ts";
import { useClients } from "@/api/clients.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toIsoOrUndefined(datetimeLocal: string): string | undefined {
  return datetimeLocal ? new Date(datetimeLocal).toISOString() : undefined;
}
function toCsv(arr: string[] | null): string {
  return (arr ?? []).join(", ");
}
function fromCsv(value: string): string[] | undefined {
  const items = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : undefined;
}

const schema = z.object({
  jobNumber: z.string().min(1, "Required"),
  title: z.string().min(1, "Required"),
  description: z.string().optional(),
  jobType: z.string().min(1, "Required"),
  priority: z.enum(SCHEDULED_JOB_PRIORITIES),
  status: z.enum(SCHEDULED_JOB_STATUSES),
  scheduledDate: z.string().min(1, "Required"),
  scheduledStartTime: z.string().optional(),
  scheduledEndTime: z.string().optional(),
  actualStartTime: z.string().optional(),
  actualEndTime: z.string().optional(),
  completionNotes: z.string().optional(),
  location: z.string().optional(),
  clientId: z.string().optional(),
  clientName: z.string().optional(),
  projectId: z.string().optional(),
  requiredSkills: z.string().optional(),
  requiredEquipment: z.string().optional(),
  recurringPattern: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  jobNumber: "",
  title: "",
  description: "",
  jobType: "",
  priority: "medium",
  status: "scheduled",
  scheduledDate: "",
  scheduledStartTime: "",
  scheduledEndTime: "",
  actualStartTime: "",
  actualEndTime: "",
  completionNotes: "",
  location: "",
  clientId: "",
  clientName: "",
  projectId: "",
  requiredSkills: "",
  requiredEquipment: "",
  recurringPattern: "",
};

export function ScheduledJobFormDialog({ open, onOpenChange, job }: { open: boolean; onOpenChange: (open: boolean) => void; job?: ScheduledJob | null }) {
  const { currentUserId } = useCurrentUser();
  const { data: projects } = useProjects();
  const { data: clients } = useClients();
  const createJob = useCreateScheduledJob();
  const updateJob = useUpdateScheduledJob(job?.id ?? "");
  const isEditing = !!job;

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });

  useEffect(() => {
    if (!open) return;
    if (job) {
      form.reset({
        jobNumber: job.jobNumber,
        title: job.title,
        description: job.description ?? "",
        jobType: job.jobType,
        priority: job.priority,
        status: job.status,
        scheduledDate: job.scheduledDate,
        scheduledStartTime: toDatetimeLocal(job.scheduledStartTime),
        scheduledEndTime: toDatetimeLocal(job.scheduledEndTime),
        actualStartTime: toDatetimeLocal(job.actualStartTime),
        actualEndTime: toDatetimeLocal(job.actualEndTime),
        completionNotes: job.completionNotes ?? "",
        location: job.location ?? "",
        clientId: job.clientId ?? "",
        clientName: job.clientName ?? "",
        projectId: job.projectId ?? "",
        requiredSkills: toCsv(job.requiredSkills),
        requiredEquipment: toCsv(job.requiredEquipment),
        recurringPattern: job.recurringPattern ?? "",
      });
    } else {
      form.reset(DEFAULT_VALUES);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, job]);

  const onSubmit = async (values: FormValues) => {
    const payload = {
      ...values,
      description: values.description || undefined,
      scheduledStartTime: toIsoOrUndefined(values.scheduledStartTime ?? ""),
      scheduledEndTime: toIsoOrUndefined(values.scheduledEndTime ?? ""),
      actualStartTime: toIsoOrUndefined(values.actualStartTime ?? ""),
      actualEndTime: toIsoOrUndefined(values.actualEndTime ?? ""),
      completionNotes: values.completionNotes || undefined,
      location: values.location || undefined,
      clientId: values.clientId || undefined,
      clientName: values.clientName || undefined,
      projectId: values.projectId || undefined,
      requiredSkills: fromCsv(values.requiredSkills ?? ""),
      requiredEquipment: fromCsv(values.requiredEquipment ?? ""),
      recurringPattern: values.recurringPattern || undefined,
    };
    try {
      if (isEditing) {
        await updateJob.mutateAsync(payload);
        toast.success("Scheduled job updated");
      } else {
        if (!currentUserId) {
          toast.error("Select a Current User first (sidebar) -- createdBy is required.");
          return;
        }
        await createJob.mutateAsync({ ...payload, createdBy: currentUserId });
        toast.success("Scheduled job created");
      }
      onOpenChange(false);
    } catch (err) {
      // e.g. chk_scheduled_jobs_actual_end_after_start -- surfaced as-is.
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  const isPending = createJob.isPending || updateJob.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Scheduled Job" : "New Scheduled Job"}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="jobNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Number *</FormLabel>
                    <FormControl>
                      <Input placeholder="SJ-0001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="jobType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Type *</FormLabel>
                    <FormControl>
                      <Input placeholder="installation, repair, ..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title *</FormLabel>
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
                    <Textarea rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SCHEDULED_JOB_PRIORITIES.map((p) => (
                          <SelectItem key={p} value={p}>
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
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {SCHEDULED_JOB_STATUSES.map((s) => (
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
                name="scheduledDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled Date *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="None" />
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
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
                        const c = clients?.find((cl) => cl.id === v);
                        if (c) form.setValue("clientName", c.name);
                      }}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="None" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(clients ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>Independent of Project -- a dispatched job can exist with no project wrapper.</FormDescription>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Location</FormLabel>
                  <FormControl>
                    <Input placeholder="Optional" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="scheduledStartTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled Start</FormLabel>
                    <FormControl>
                      {/* [Technician report simplification, B3] lang="en-GB"
                          nudges Chromium's native picker to 24-hour -- not
                          a cross-browser guarantee (no standard web
                          technique forces this; Firefox follows the OS
                          setting regardless). Value format unaffected. */}
                      <Input type="datetime-local" lang="en-GB" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="scheduledEndTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scheduled End</FormLabel>
                    <FormControl>
                      {/* [Technician report simplification, B3] lang="en-GB"
                          nudges Chromium's native picker to 24-hour -- not
                          a cross-browser guarantee (no standard web
                          technique forces this; Firefox follows the OS
                          setting regardless). Value format unaffected. */}
                      <Input type="datetime-local" lang="en-GB" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="actualStartTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Actual Start</FormLabel>
                    <FormControl>
                      {/* [Technician report simplification, B3] lang="en-GB"
                          nudges Chromium's native picker to 24-hour -- not
                          a cross-browser guarantee (no standard web
                          technique forces this; Firefox follows the OS
                          setting regardless). Value format unaffected. */}
                      <Input type="datetime-local" lang="en-GB" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="actualEndTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Actual End</FormLabel>
                    <FormControl>
                      {/* [Technician report simplification, B3] lang="en-GB"
                          nudges Chromium's native picker to 24-hour -- not
                          a cross-browser guarantee (no standard web
                          technique forces this; Firefox follows the OS
                          setting regardless). Value format unaffected. */}
                      <Input type="datetime-local" lang="en-GB" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="requiredSkills"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Required Skills</FormLabel>
                    <FormControl>
                      <Input placeholder="comma-separated, optional" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="requiredEquipment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Required Equipment</FormLabel>
                    <FormControl>
                      <Input placeholder="comma-separated, optional" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="recurringPattern"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Recurring Pattern</FormLabel>
                  <FormControl>
                    <Input placeholder="Optional" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="completionNotes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Completion Notes</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Scheduled Job"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
