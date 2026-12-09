// Shared "what is this work_assignment/work_session/work_progress_update
// actually pointing at" resolver -- every one of those tables uses the same
// exactly-one-of-four independent nullable FK shape (DATABASE_V3.md §31), so
// every screen that lists them needs the same lookup logic. Task is included
// structurally (projects.tasks) but has no CRUD anywhere in this app yet, so
// it only ever renders its raw id -- not selectable as a target in any form.
import type { Project } from "@/api/projects.ts";
import type { WorkOrder } from "@/api/work-orders.ts";
import type { ScheduledJob } from "@/api/scheduled-jobs.ts";

export type WorkTargetRefs = {
  projectId?: string | null;
  workOrderId?: string | null;
  scheduledJobId?: string | null;
  taskId?: string | null;
};

export type WorkTargetLookups = {
  projects?: Project[];
  workOrders?: WorkOrder[];
  scheduledJobs?: ScheduledJob[];
};

export function describeWorkTarget(target: WorkTargetRefs, lookups: WorkTargetLookups): { kind: string; label: string } | null {
  if (target.projectId) {
    const p = lookups.projects?.find((x) => x.id === target.projectId);
    return { kind: "Project", label: p?.name ?? target.projectId };
  }
  if (target.workOrderId) {
    const w = lookups.workOrders?.find((x) => x.id === target.workOrderId);
    return { kind: "Work Order", label: w ? `${w.number} — ${w.title}` : target.workOrderId };
  }
  if (target.scheduledJobId) {
    const s = lookups.scheduledJobs?.find((x) => x.id === target.scheduledJobId);
    return { kind: "Scheduled Job", label: s ? `${s.jobNumber} — ${s.title}` : target.scheduledJobId };
  }
  if (target.taskId) {
    return { kind: "Task", label: target.taskId };
  }
  return null;
}
