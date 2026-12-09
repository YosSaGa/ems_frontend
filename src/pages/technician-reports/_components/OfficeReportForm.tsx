import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { useCreateTechnicianReport, useUpdateTechnicianReport, type TechnicianReport } from "@/api/technician-reports.ts";
import { useAttendanceRecords } from "@/api/attendance.ts";
import { useMyTeamMember } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";

// [Office reports as Daily Task Reports] A free-standing daily activity
// summary an office employee files so their manager knows what they did --
// NOT a lighter-weight version of TechnicianReportForm.tsx, so it doesn't
// share that form's Project/Work Order/Work Type/Labor Rate/Location
// concepts at all, not even as disabled/derived display. What's left:
// Employee (display), what they worked on today, the time range from
// today's attendance (editable) -- "when you worked today," not tied to
// billing, so it stays meaningful with no Project attached -- and a
// read-only Hours Worked/Overtime Hours preview [restored after `v101`
// briefly removed it alongside the actual billing-shaped fields: hours are
// legitimate to track for anyone regardless of role, unlike labor RATE,
// which stays gone since there's no Project/Work Order to bill it against].
// The only real precondition is the one `v98` already built: a real
// same-day hr.attendance_records clock-in/out (enforced server-side; this
// form has nothing of its own to precondition on since Project is gone).
const schema = z.object({
  workDescription: z.string().min(1, "Required"),
  startTime: z.string().min(1, "Required"),
  endTime: z.string().min(1, "Required"),
});

type FormValues = z.infer<typeof schema>;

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
function todayDateKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type Props = {
  report?: TechnicianReport | null;
  mergeSaveSubmit: boolean;
  onSaved: (report: TechnicianReport) => void;
  onCancel?: () => void;
};

export function OfficeReportForm({ report, mergeSaveSubmit, onSaved, onCancel }: Props) {
  const isEditing = !!report;
  const { me } = useMyTeamMember();

  const technicianId = isEditing ? (report!.technicianId ?? undefined) : me?.id;
  const technicianName = isEditing ? report!.technicianName : me?.name;

  // [Office-employee report flow] "Start/end time should auto-fill from
  // that day's clock_attendance check-in/check-out, editable." A
  // best-effort, per-viewer PRE-FILL convenience only -- the backend
  // independently and authoritatively re-resolves today's real
  // hr.attendance_records row itself at create() time (and rejects if it
  // doesn't have both a check-in and check-out yet); if this client-side
  // "today" guess is ever off by a day at a timezone boundary, the worst
  // case is an empty pre-fill the person fills in by hand, never a wrong
  // value silently submitted (they can always see and edit what's here
  // before saving).
  const { data: attendanceRecords } = useAttendanceRecords(technicianId);
  const todaysAttendance = useMemo(() => (attendanceRecords ?? []).find((r) => r.date === todayDateKey()), [attendanceRecords]);

  const createReport = useCreateTechnicianReport();
  const updateReport = useUpdateTechnicianReport(report?.id ?? "");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { workDescription: "", startTime: "", endTime: "" },
  });

  useEffect(() => {
    if (report) {
      form.reset({
        workDescription: report.workDescription,
        startTime: toDatetimeLocal(report.startTime),
        endTime: toDatetimeLocal(report.endTime),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  useEffect(() => {
    if (isEditing || !todaysAttendance) return;
    if (todaysAttendance.checkInAt) form.setValue("startTime", toDatetimeLocal(todaysAttendance.checkInAt));
    if (todaysAttendance.checkOutAt) form.setValue("endTime", toDatetimeLocal(todaysAttendance.checkOutAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todaysAttendance, isEditing]);

  const startTime = form.watch("startTime");
  const endTime = form.watch("endTime");
  // [Restore Hours/OT, this task] Read-only preview only -- same as before
  // `v101`'s rewrite removed it. Hours Worked/Overtime Hours are never part
  // of this form's own payload (the backend independently (re-)computes
  // and stores both from its own attendance-window resolution at create()
  // time); this is purely a client-side preview of what that'll be, not an
  // editable input.
  const previewHoursWorked = hoursBetween(startTime ? toIso(startTime) : "", endTime ? toIso(endTime) : "");

  const onSubmit = async (values: FormValues) => {
    if (!technicianId) {
      toast.error("No employee profile linked to this user -- can't resolve an identity for this report.");
      return;
    }
    const shared = { workDescription: values.workDescription };
    try {
      if (isEditing) {
        const saved = await updateReport.mutateAsync({
          ...shared,
          startTime: toIso(values.startTime),
          endTime: toIso(values.endTime),
          ...(mergeSaveSubmit ? { status: "submitted" as const } : {}),
        });
        toast.success(mergeSaveSubmit ? "Report submitted" : "Report updated");
        onSaved(saved);
      } else {
        const saved = await createReport.mutateAsync({
          ...shared,
          startTime: toIso(values.startTime),
          endTime: toIso(values.endTime),
          ...(mergeSaveSubmit ? { status: "submitted" as const } : {}),
        });
        toast.success(mergeSaveSubmit ? "Report created and submitted" : "Report created");
        onSaved(saved);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  const isPending = createReport.isPending || updateReport.isPending;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="pt-6 space-y-6">
            <div className="space-y-1.5">
              <FormLabel>Employee</FormLabel>
              <Input value={technicianName ?? ""} disabled className="bg-muted" />
            </div>

            <FormField
              control={form.control}
              name="workDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>What did you work on today? *</FormLabel>
                  <FormControl>
                    <Textarea rows={4} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Start Time *<span className="text-xs text-muted-foreground font-normal"> (from today's clock-in, editable)</span>
                    </FormLabel>
                    <FormControl>
                      <Input type="datetime-local" lang="en-GB" {...field} />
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
                      End Time *<span className="text-xs text-muted-foreground font-normal"> (from today's clock-out, editable)</span>
                    </FormLabel>
                    <FormControl>
                      <Input type="datetime-local" lang="en-GB" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  title="Anything beyond 8 hours in this span counts as overtime -- the same rule the technician path uses."
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : mergeSaveSubmit ? "Save & Submit" : isEditing ? "Save Changes" : "Create Report"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
