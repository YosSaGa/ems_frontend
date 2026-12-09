import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useProjects } from "@/api/projects.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useScheduledJobs } from "@/api/scheduled-jobs.ts";

export type WorkTargetKind = "project" | "workOrder" | "scheduledJob";

export type WorkTargetValue = {
  kind: WorkTargetKind;
  id: string;
};

// Generic "point at any project/WO/scheduled job" picker: a target-type
// select plus the matching instance select, unrestricted by assignment.
// Used by AssignmentFormDialog, a manager tool for CREATING a
// hr.work_assignments row in the first place -- it must be able to target
// anything, not just what's already assigned. The Check-In dialog does NOT
// use this anymore (see AssignedWorkPicker in pages/my-work/_components):
// a technician must only ever be able to check in to their own assigned
// work, which this unrestricted picker has no way to enforce. Task is
// deliberately not offered -- projects.tasks has no CRUD/list endpoint
// anywhere in this app yet, so there is nothing to pick from.
export function WorkTargetPicker({ value, onChange }: { value: WorkTargetValue | null; onChange: (value: WorkTargetValue | null) => void }) {
  const { data: projects } = useProjects();
  const { data: workOrders } = useWorkOrders();
  const { data: scheduledJobs } = useScheduledJobs();

  const options = (() => {
    switch (value?.kind) {
      case "project":
        return (projects ?? []).map((p) => ({ id: p.id, label: p.name }));
      case "workOrder":
        return (workOrders ?? []).map((w) => ({ id: w.id, label: `${w.number} — ${w.title}` }));
      case "scheduledJob":
        return (scheduledJobs ?? []).map((s) => ({ id: s.id, label: `${s.jobNumber} — ${s.title}` }));
      default:
        return [];
    }
  })();

  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        value={value?.kind ?? undefined}
        onValueChange={(kind) => onChange({ kind: kind as WorkTargetKind, id: "" })}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Target type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="project">Project</SelectItem>
          <SelectItem value="workOrder">Work Order</SelectItem>
          <SelectItem value="scheduledJob">Scheduled Job</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={value?.id || undefined}
        onValueChange={(id) => value && onChange({ kind: value.kind, id })}
        disabled={!value?.kind}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder={value?.kind ? "Choose one" : "Pick a type first"} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function workTargetToFields(value: WorkTargetValue | null): { projectId?: string; workOrderId?: string; scheduledJobId?: string } {
  if (!value || !value.id) return {};
  if (value.kind === "project") return { projectId: value.id };
  if (value.kind === "workOrder") return { workOrderId: value.id };
  return { scheduledJobId: value.id };
}
