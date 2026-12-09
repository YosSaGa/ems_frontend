import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { WorkTargetPicker, workTargetToFields, type WorkTargetValue } from "@/components/shared/WorkTargetPicker.tsx";
import { useTeamMembers } from "@/api/team-members.ts";
import { useCreateWorkAssignment } from "@/api/work-assignments.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { ApiError } from "@/api/client.ts";

export function AssignmentFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { currentUserId } = useCurrentUser();
  const { data: teamMembers } = useTeamMembers();
  const createAssignment = useCreateWorkAssignment();

  const [teamMemberId, setTeamMemberId] = useState("");
  const [target, setTarget] = useState<WorkTargetValue | null>(null);
  const [isPrimary, setIsPrimary] = useState(false);
  const [assignmentRole, setAssignmentRole] = useState("");

  const reset = () => {
    setTeamMemberId("");
    setTarget(null);
    setIsPrimary(false);
    setAssignmentRole("");
  };

  const handleSubmit = async () => {
    if (!teamMemberId || !target?.id) {
      toast.error("Choose an employee and a work item");
      return;
    }
    try {
      await createAssignment.mutateAsync({
        teamMemberId,
        ...workTargetToFields(target),
        isPrimary,
        assignmentRole: assignmentRole || undefined,
        assignedBy: currentUserId ?? undefined,
      });
      toast.success("Assignment created");
      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to create assignment");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Work</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Employee *</Label>
            <Select value={teamMemberId || undefined} onValueChange={setTeamMemberId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose an employee" />
              </SelectTrigger>
              <SelectContent>
                {(teamMembers ?? []).map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} — {m.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Work Item *</Label>
            <WorkTargetPicker value={target} onChange={setTarget} />
          </div>

          <div className="space-y-1.5">
            <Label>Role on this assignment</Label>
            <Input value={assignmentRole} onChange={(e) => setAssignmentRole(e.target.value)} placeholder="e.g. Lead Technician, Support" />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="isPrimary" checked={isPrimary} onCheckedChange={(v) => setIsPrimary(v === true)} />
            <Label htmlFor="isPrimary" className="font-normal">
              Primary assignee for this work item
            </Label>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={createAssignment.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createAssignment.isPending}>
            {createAssignment.isPending ? "Saving..." : "Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
