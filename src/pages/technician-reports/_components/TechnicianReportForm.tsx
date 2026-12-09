import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { PhotoListField } from "./PhotoListField.tsx";
import {
  useCreateTechnicianReport,
  useUpdateTechnicianReport,
  WORK_TYPES,
  type TechnicianReport,
  type Photo,
  type WorkType,
} from "@/api/technician-reports.ts";
import { useWorkOrders, type WorkOrderType } from "@/api/work-orders.ts";
import { useProjects, useProject } from "@/api/projects.ts";
import { useWorkAssignments } from "@/api/work-assignments.ts";
import { useWorkSession, useWorkSessions } from "@/api/work-sessions.ts";
import { useMyTeamMember } from "@/api/team-members.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

const DEFAULT_LABOR_RATE = 300;

const schema = z
  .object({
    projectId: z.string().optional(),
    workOrderId: z.string().optional(),
    workDescription: z.string().min(1, "Required"),
    workType: z.enum(WORK_TYPES),
    location: z.string().optional(),
    startTime: z.string().min(1, "Required"),
    endTime: z.string().min(1, "Required"),
    laborRate: z.preprocess((v) => (v === "" || v === undefined ? undefined : Number(v)), z.number().min(0).optional()),
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), { message: "End time must be after start time", path: ["endTime"] });

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  projectId: "",
  workOrderId: "",
  workDescription: "",
  workType: "repair",
  location: "",
  startTime: "",
  endTime: "",
  laborRate: undefined,
};

function toReportWorkType(type: WorkOrderType): WorkType {
  if ((WORK_TYPES as readonly string[]).includes(type)) {
    return type as WorkType;
  }

  return "other";
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toIso(datetimeLocal: string): string {
  return new Date(datetimeLocal).toISOString();
}
function hoursBetween(startIso: string, endIso: string): number | null {
  if (!startIso || !endIso) return null;
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.round((ms / 3_600_000) * 100) / 100;
}

type Props = {
  report?: TechnicianReport | null;
  presetWorkOrderId?: string;
  presetWorkSessionId?: string;
  mergeSaveSubmit: boolean;
  onSaved: (report: TechnicianReport) => void;
  onCancel?: () => void;
};

export function TechnicianReportForm({ report, presetWorkOrderId, presetWorkSessionId, mergeSaveSubmit, onSaved, onCancel }: Props) {
  const isEditing = !!report;

  const { hasPermission } = useCurrentUser();
  const canEditTimes = hasPermission("technician_reports.update");

  const { me, isLoading: isLoadingMe } = useMyTeamMember();
  const technicianId = isEditing ? (report!.technicianId ?? undefined) : me?.id;
  const technicianName = isEditing ? report!.technicianName : me?.name;

  const { data: projects } = useProjects({ excludeCompleted: true });
  const { data: workOrders } = useWorkOrders();
  const { data: assignments } = useWorkAssignments(technicianId ? { teamMemberId: technicianId, excludeCompletedWorkOrders: true } : undefined);
  const assignedWorkOrderIds = useMemo(() => new Set((assignments ?? []).filter((a) => a.workOrderId).map((a) => a.workOrderId as string)), [assignments]);

  const createReport = useCreateTechnicianReport();
  const updateReport = useUpdateTechnicianReport(report?.id ?? "");

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });
  const [photoList, setPhotoList] = useState<Photo[]>([]);

  const selectedProjectId = form.watch("projectId");
  const selectedWorkOrderId = form.watch("workOrderId");
  const startTime = form.watch("startTime");
  const endTime = form.watch("endTime");

  const assignedWorkOrdersInProject = useMemo(
    () =>
      (workOrders ?? []).filter(
        (w) => w.projectId === selectedProjectId && (assignedWorkOrderIds.has(w.id) || (isEditing && w.id === report?.workOrderId)),
      ),
    [workOrders, selectedProjectId, assignedWorkOrderIds, isEditing, report],
  );
  const currentReportProjectId = isEditing ? (report?.projectId ?? undefined) : undefined;
  const { data: currentReportProject } = useProject(currentReportProjectId);
  const projectOptions = useMemo(() => {
    const list = projects ?? [];
    if (currentReportProject && !list.some((p) => p.id === currentReportProject.id)) {
      return [...list, currentReportProject];
    }
    return list;
  }, [projects, currentReportProject]);
  const selectedWorkOrder = (workOrders ?? []).find((w) => w.id === selectedWorkOrderId) ?? null;
  const workTypeIsDerived = !!selectedWorkOrder;

  const { data: allMySessions } = useWorkSessions(technicianId ? { teamMemberId: technicianId } : undefined);
  const latestSessionForSelectedWorkOrder = useMemo(() => {
    if (!selectedWorkOrderId) return null;
    const matches = (allMySessions ?? []).filter((s) => s.workOrderId === selectedWorkOrderId);
    return matches[0] ?? null;
  }, [allMySessions, selectedWorkOrderId]);

  const sessionIdToResolve = isEditing ? (report!.workSessionId ?? undefined) : (presetWorkSessionId ?? latestSessionForSelectedWorkOrder?.id);
  const { data: linkedSession } = useWorkSession(sessionIdToResolve);
  const isTimeDerived = !!linkedSession;
  const timesLocked = isTimeDerived && !canEditTimes;
  const missingCompletedSession =
    !isEditing && !presetWorkSessionId && !!selectedWorkOrderId && (!latestSessionForSelectedWorkOrder || !latestSessionForSelectedWorkOrder.checkOutAt);

  const hasKnownSession = isEditing ? !!report!.workSessionId : !!presetWorkSessionId;
  const derivedWorkOrder = hasKnownSession && linkedSession ? (workOrders ?? []).find((w) => w.id === linkedSession.workOrderId) ?? null : null;
  const { data: derivedProject } = useProject(derivedWorkOrder?.projectId ?? undefined);

  useEffect(() => {
    if (report) {
      form.reset({
        projectId: report.projectId ?? "",
        workOrderId: report.workOrderId ?? "",
        workDescription: report.workDescription,
        workType: report.workType ?? DEFAULT_VALUES.workType,
        location: report.location ?? "",
        startTime: toDatetimeLocal(report.startTime),
        endTime: toDatetimeLocal(report.endTime),
        laborRate: report.laborRate ? Number(report.laborRate) : undefined,
      });
      setPhotoList(report.photos ?? []);
    } else {
      const presetWorkOrder = presetWorkOrderId
        ? (workOrders ?? []).find((w) => w.id === presetWorkOrderId)
        : undefined;

      form.reset({
        ...DEFAULT_VALUES,
        projectId: presetWorkOrder?.projectId ?? "",
        workOrderId: presetWorkOrderId ?? "",
        workType: presetWorkOrder
          ? toReportWorkType(presetWorkOrder.type)
          : DEFAULT_VALUES.workType,
      });

      setPhotoList([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, presetWorkOrderId, workOrders]);

  useEffect(() => {
    if (!linkedSession) return;
    form.setValue("startTime", toDatetimeLocal(linkedSession.startedAt ?? linkedSession.checkInAt));
    form.setValue("endTime", toDatetimeLocal(linkedSession.checkOutAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedSession]);

  useEffect(() => {
    if (selectedWorkOrder) {
      form.setValue(
        "workType",
        toReportWorkType(selectedWorkOrder.type),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWorkOrder]);

  const previewHoursWorked = hoursBetween(startTime ? toIso(startTime) : "", endTime ? toIso(endTime) : "");

  const onSubmit = async (values: FormValues) => {
    if (!technicianId) {
      toast.error("No employee profile linked to this user -- can't resolve a technician identity for this report.");
      return;
    }
    if (!isEditing && !values.workOrderId) {
      form.setError("workOrderId", { message: "Required" });
      return;
    }
    if (missingCompletedSession) {
      toast.error("You must check out of the job before creating a Technician Report.");
      return;
    }
    const shared = {
      workDescription: values.workDescription,
      workType: values.workType,
      location: values.location || undefined,
      photos: photoList.filter((p) => p.url.trim().length > 0),
    };
    try {
      if (isEditing) {
        const saved = await updateReport.mutateAsync({
          ...shared,
          projectId: values.projectId || undefined,
          workOrderId: values.workOrderId || undefined,
          startTime: toIso(values.startTime),
          endTime: toIso(values.endTime),
          ...(canEditTimes ? { laborRate: values.laborRate } : {}),
          ...(mergeSaveSubmit ? { status: "submitted" as const } : {}),
        });
        toast.success(mergeSaveSubmit ? "Report submitted" : "Technician report updated");
        onSaved(saved);
      } else {
        const saved = await createReport.mutateAsync({
          ...shared,
          workOrderId: values.workOrderId!,
          workSessionId: presetWorkSessionId,
          ...(mergeSaveSubmit ? { status: "submitted" as const } : {}),
        });
        toast.success(mergeSaveSubmit ? "Report created and submitted" : "Technician report created");
        onSaved(saved);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  const isPending = createReport.isPending || updateReport.isPending;
  const noTechnician = !isEditing && !isLoadingMe && !me;

  if (noTechnician) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            No employee profile is linked to the current user, so there's no technician identity to create this report as. Pick a different Current
            User (sidebar), or link this user to a team member record.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <FormLabel>Technician</FormLabel>
                <Input value={technicianName ?? ""} disabled className="bg-muted" />
              </div>
              <div className="space-y-1.5">
                <FormLabel>Report / Date</FormLabel>
                <Input
                  value={isEditing ? `${report!.id.slice(0, 8).toUpperCase()} · ${formatDateTime(report!.date)}` : "Generated on save"}
                  disabled
                  className="bg-muted text-xs"
                />
              </div>
            </div>

            {hasKnownSession ? (
              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                <span className="text-muted-foreground">Project:</span> <span className="font-medium">{derivedProject?.name ?? "—"}</span>
                <span className="text-muted-foreground mx-2">·</span>
                <span className="text-muted-foreground">Work Order:</span>{" "}
                <span className="font-medium">{derivedWorkOrder ? `${derivedWorkOrder.number} — ${derivedWorkOrder.title}` : "—"}</span>
                <span className="text-xs text-muted-foreground font-normal"> (from Work Session)</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(v) => {
                          field.onChange(v);
                          form.setValue("workOrderId", "");
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="None" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projectOptions.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                              {p.status === "completed" && " (completed)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="workOrderId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Work Order</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange} disabled={!selectedProjectId || !!presetWorkOrderId}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder={selectedProjectId ? "None assigned" : "Pick a project first"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {assignedWorkOrdersInProject.map((w) => (
                            <SelectItem key={w.id} value={w.id}>
                              {w.number} — {w.title}
                              {w.status === "completed" && " (completed)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selectedProjectId && assignedWorkOrdersInProject.length === 0 && (
                        <p className="text-xs text-muted-foreground">No Work Orders in this Project are assigned to you.</p>
                      )}
                      {missingCompletedSession && (
                        <p className="text-xs text-destructive">You must check out of the job before creating a Technician Report for this Work Order.</p>
                      )}
                    </FormItem>
                  )}
                />
              </div>
            )}

            <FormField
              control={form.control}
              name="workDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Work Description *</FormLabel>
                  <FormControl>
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="workType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Work Type *{workTypeIsDerived && <span className="text-xs text-muted-foreground font-normal"> (from Work Order)</span>}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={workTypeIsDerived}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {WORK_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Start Time *
                      {isTimeDerived && <span className="text-xs text-muted-foreground font-normal"> (from Work Session{canEditTimes ? ", editable" : ""})</span>}
                    </FormLabel>
                    <FormControl>
                      <Input type="datetime-local" lang="en-GB" disabled={timesLocked} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      End Time *
                      {isTimeDerived && <span className="text-xs text-muted-foreground font-normal"> (from Work Session{canEditTimes ? ", editable" : ""})</span>}
                    </FormLabel>
                    <FormControl>
                      <Input type="datetime-local" lang="en-GB" disabled={false} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <FormLabel>Hours Worked</FormLabel>
                <Input value={previewHoursWorked ?? "—"} disabled className="bg-muted" />
              </div>
              <div className="space-y-1.5">
                <FormLabel>Overtime Hours</FormLabel>
                <Input
                  value={isEditing ? (report!.overtimeHours ?? "0.00") : "Calculated on save"}
                  disabled
                  className="bg-muted text-xs"
                  title="Calculated from your working schedule's normal end time -- the same rule Employee Attendance overtime already uses."
                />
              </div>
              {canEditTimes && isEditing ? (
                <FormField
                  control={form.control}
                  name="laborRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Labor Rate ($/hr)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} step="0.01" {...field} value={field.value ?? ""} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              ) : (
                <div className="space-y-1.5">
                  <FormLabel>Labor Rate ($/hr)</FormLabel>
                  <Input value={`${DEFAULT_LABOR_RATE.toFixed(2)} (standard rate)`} disabled className="bg-muted text-xs" />
                </div>
              )}
            </div>

            <PhotoListField value={photoList} onChange={setPhotoList} employeeId={technicianId} />
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isPending || missingCompletedSession}>
            {isPending ? "Saving..." : mergeSaveSubmit ? "Save & Submit" : isEditing ? "Save Changes" : "Create Report"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
