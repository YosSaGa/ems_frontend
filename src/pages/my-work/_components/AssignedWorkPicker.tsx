import { useEffect, useMemo, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { useProjects } from "@/api/projects.ts";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useScheduledJobs } from "@/api/scheduled-jobs.ts";
import { useWorkAssignments } from "@/api/work-assignments.ts";
import type { WorkTargetValue } from "@/components/shared/WorkTargetPicker.tsx";

type Leaf = { target: WorkTargetValue; label: string };
type Group = { key: string; label: string; leaves: Leaf[] };

function targetKey(t: WorkTargetValue) {
  return `${t.kind}:${t.id}`;
}

// Technician-facing "what am I checking in to" picker -- unlike the generic
// WorkTargetPicker (still used as-is by the manager-facing AssignmentFormDialog,
// which must be able to point at ANY project/WO/scheduled job to create a new
// assignment in the first place), this one only ever offers the current
// technician's own hr.work_assignments rows, so a technician can never check
// in to work nobody assigned them. Reuses the same assignment data/API the
// rest of the app already relies on -- no second assignment system.
//
// Real business shape: Project -> Work Order (or a sibling Scheduled Job,
// both children of a Project in this schema) -> that's the check-in target;
// neither has a further nested "schedule" sub-entity to select in this
// architecture, so there's no third step. A minority of assignments point
// straight at a Project (no specific Work Order) or at a Scheduled Job with
// no project_id at all -- both are handled as their own one-item group
// rather than being hidden or mis-nested under an unrelated project.
export function AssignedWorkPicker({
  teamMemberId,
  value,
  onChange,
}: {
  teamMemberId: string;
  value: WorkTargetValue | null;
  onChange: (value: WorkTargetValue | null) => void;
}) {
  const { data: assignments, isLoading: isLoadingAssignments } = useWorkAssignments({ teamMemberId, excludeCompletedWorkOrders: true });
  const { data: projects } = useProjects();
  const { data: workOrders } = useWorkOrders();
  const { data: scheduledJobs } = useScheduledJobs();

  const workOrderById = useMemo(() => new Map((workOrders ?? []).map((w) => [w.id, w])), [workOrders]);
  const scheduledJobById = useMemo(() => new Map((scheduledJobs ?? []).map((s) => [s.id, s])), [scheduledJobs]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);

  const groups = useMemo<Group[]>(() => {
    const byProject = new Map<string, Group>();
    const loose: Group[] = [];

    for (const a of assignments ?? []) {
      if (a.workOrderId) {
        const wo = workOrderById.get(a.workOrderId);
        if (!wo) continue;
        // [Work Order lifecycle] A completed Work Order can't be checked
        // in to (backend rejects it) -- hidden here rather than shown
        // disabled, since a Select option has no good way to show *why*
        // it's unavailable. Reopen the Work Order (set it back to e.g.
        // in_progress) to check in again.
        if (wo.status === "completed") continue;
        const leaf: Leaf = { target: { kind: "workOrder", id: a.workOrderId }, label: `${wo.number} — ${wo.title}` };
        const project = projectById.get(wo.projectId);
        const key = `project:${wo.projectId}`;
        if (!byProject.has(key)) byProject.set(key, { key, label: project?.name ?? wo.projectId, leaves: [] });
        byProject.get(key)!.leaves.push(leaf);
      } else if (a.scheduledJobId) {
        const sj = scheduledJobById.get(a.scheduledJobId);
        if (!sj) continue;
        const leaf: Leaf = { target: { kind: "scheduledJob", id: a.scheduledJobId }, label: `${sj.jobNumber} — ${sj.title}` };
        if (sj.projectId) {
          const project = projectById.get(sj.projectId);
          const key = `project:${sj.projectId}`;
          if (!byProject.has(key)) byProject.set(key, { key, label: project?.name ?? sj.projectId, leaves: [] });
          byProject.get(key)!.leaves.push(leaf);
        } else {
          loose.push({ key: `loose:${targetKey(leaf.target)}`, label: `${leaf.label} (no project)`, leaves: [leaf] });
        }
      } else if (a.projectId) {
        const project = projectById.get(a.projectId);
        // [Selection lists -- item 5] Symmetric with the completed-Work-Order
        // exclusion above -- a completed Project can't be checked into either.
        if (project?.status === "completed") continue;
        const leaf: Leaf = { target: { kind: "project", id: a.projectId }, label: "Entire Project (no specific Work Order)" };
        const key = `project:${a.projectId}`;
        if (!byProject.has(key)) byProject.set(key, { key, label: project?.name ?? a.projectId, leaves: [] });
        byProject.get(key)!.leaves.push(leaf);
      }
    }

    return [...byProject.values(), ...loose];
  }, [assignments, workOrderById, scheduledJobById, projectById]);

  const findGroupFor = (v: WorkTargetValue | null) => {
    if (!v?.id) return null;
    return groups.find((g) => g.leaves.some((l) => l.target.kind === v.kind && l.target.id === v.id)) ?? null;
  };

  const [groupKey, setGroupKey] = useState<string | null>(() => findGroupFor(value)?.key ?? null);

  // Stay in sync if the parent resets/changes the preselected target (e.g.
  // the dialog is reopened with a different assigned-work preset).
  useEffect(() => {
    setGroupKey(findGroupFor(value)?.key ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.kind, value?.id]);

  const selectedGroup = groups.find((g) => g.key === groupKey) ?? null;

  if (isLoadingAssignments) {
    return <p className="text-sm text-muted-foreground">Loading your assigned work...</p>;
  }

  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">You have no assigned work to check in to yet.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        value={groupKey ?? undefined}
        onValueChange={(key) => {
          setGroupKey(key);
          onChange(null);
        }}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Project" />
        </SelectTrigger>
        <SelectContent>
          {groups.map((g) => (
            <SelectItem key={g.key} value={g.key}>
              {g.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={value?.id ? targetKey(value) : undefined}
        onValueChange={(key) => {
          const leaf = selectedGroup?.leaves.find((l) => targetKey(l.target) === key);
          if (leaf) onChange(leaf.target);
        }}
        disabled={!selectedGroup}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder={selectedGroup ? "Work item" : "Pick a project first"} />
        </SelectTrigger>
        <SelectContent>
          {(selectedGroup?.leaves ?? []).map((l) => (
            <SelectItem key={targetKey(l.target)} value={targetKey(l.target)}>
              {l.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
