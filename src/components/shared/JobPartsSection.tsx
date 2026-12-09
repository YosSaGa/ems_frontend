import { Fragment, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { CreateJobPartDialog } from "@/pages/job-parts/_components/CreateJobPartDialog.tsx";
import { JobPartActionDialog, type JobPartAction } from "@/pages/job-parts/_components/JobPartActionDialog.tsx";
import {
  useJobParts,
  useJobPartsSummary,
  useJobPartUsageBreakdown,
  useDeleteJobPart,
  useReturnJobPart,
  useJobPartWarehouses,
  displayActionsFor,
  discrepancyQuantity,
  canDelete,
  type JobPart,
  type JobPartSummaryGroup,
} from "@/api/job-parts.ts";
import { useStockMovements, type StockMovement } from "@/api/stock-movements.ts";
import { useTeamMembers } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

const ACTION_LABEL: Record<JobPartAction, string> = { request: "Request", issue: "Issue", return: "Return", cancel: "Cancel" };

// [v61 -- Job Parts Work-Order-centric redesign] "Remaining quantity" isn't
// a stored column anywhere (checked entities/schema) -- it's how much of
// what was actually issued to this line hasn't yet been consumed or sent
// back, a pure read-only display derivation from fields the backend already
// returns (never a value written anywhere, never used to compute a mutation
// payload). Floored at 0 for display safety only; the DB's own state-machine
// triggers are what actually guarantee quantityUsed+quantityReturned can
// never exceed quantityIssued.
function remainingQuantity(jp: JobPart): number {
  return Math.max(0, Number(jp.quantityIssued) - Number(jp.quantityUsed) - Number(jp.quantityReturned));
}

// [Technician report simplification, B2] The most recent thing that
// happened to this line at all -- issued/used/returned, whichever
// timestamp is latest -- shown as a real column so "when did this last
// move" doesn't require opening the per-row activity detail just to find
// out. Never guesses: a line with none of the three yet (still 'planned'/
// 'requested') has no activity, and renders as "—".
function lastActivityAt(jp: JobPart): Date | null {
  const stamps = [jp.issuedAt, jp.usedAt, jp.returnedAt].filter((s): s is string => !!s).map((s) => new Date(s));
  if (stamps.length === 0) return null;
  return new Date(Math.max(...stamps.map((d) => d.getTime())));
}

function AttributionRow({ group, teamMemberName }: { group: JobPartSummaryGroup; teamMemberName: (id: string) => string }) {
  const [open, setOpen] = useState(false);
  const entryCount = group.usageByTechnician.length + (group.unattributedUsage > 0 ? 1 : 0);
  if (entryCount === 0) return null;
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={6} className="py-0 pb-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          {entryCount > 1 ? `${entryCount} technicians recorded usage` : "Who used this"}
        </button>
        {open && (
          <div className="mt-1.5 ml-4 space-y-0.5">
            {group.usageByTechnician.map((u) => (
              <div key={u.teamMemberId} className="flex items-center justify-between text-xs text-muted-foreground max-w-xs">
                <span>{teamMemberName(u.teamMemberId)}</span>
                <span className="font-medium">{u.quantity}</span>
              </div>
            ))}
            {group.unattributedUsage > 0 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground max-w-xs">
                <span className="italic">Historical / Unattributed</span>
                <span className="font-medium">{group.unattributedUsage}</span>
              </div>
            )}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

// [Technician report simplification, B2 -- "one real merged table, not a
// nested toggle"] The previous round nested StockActivitySection as a
// collapsed toggle inside this section -- still two separate tables, just
// visually stacked, and it duplicated ground this row already covers
// (issued/used/returned totals). This replaces BOTH that toggle AND the
// old usage-only expandable ("Used By / Technician Usage") with ONE
// chronological activity feed per row, merging two DISTINCT data sources
// that neither view alone could tell the whole story from:
//   - inventory.stock_ledger (via useStockMovements, WO-scoped, filtered
//     here to this row's own events by reference_type='job_part' +
//     reference_id=jobPart.id -- confirmed live against
//     job_parts_stock_movement()'s own trigger source that this is exactly
//     how issue/return movements are tagged) -- has real timestamps for
//     Issued/Returned, but a "use" is NEVER posted to the ledger at all
//     (the trigger only fires on quantity_issued/quantity_returned
//     deltas), so the ledger alone can't show who used how much.
//   - operations.job_part_usages (via useJobPartUsageBreakdown) -- has
//     Used entries with real attribution/timestamps, but nothing about
//     Issue/Return.
// Fetched once at the section level (ledgerEvents, passed down) rather
// than re-fetching per row; job_part_usages stays on-demand per row
// (unchanged from before -- only fetched once a row is actually expanded).
function ActivityDetailRow({
  jobPart,
  ledgerEvents,
  teamMemberName,
  colSpan,
}: {
  jobPart: JobPart;
  ledgerEvents: StockMovement[];
  teamMemberName: (id: string) => string;
  colSpan: number;
}) {
  const [open, setOpen] = useState(false);
  const { data: usageEntries, isLoading } = useJobPartUsageBreakdown(jobPart.id, open);

  const ownLedgerEvents = useMemo(() => ledgerEvents.filter((m) => m.referenceType === "job_part" && m.referenceId === jobPart.id), [ledgerEvents, jobPart.id]);

  type Entry = { key: string; label: string; who: string | null; quantity: number; timestamp: Date; notes: string | null };
  const combined: Entry[] = useMemo(() => {
    const fromLedger: Entry[] = ownLedgerEvents.map((m) => ({
      key: `ledger-${m.id}`,
      label: m.movementType === "issue" ? "Issued" : m.movementType === "return" ? "Returned" : m.movementType,
      who: m.performedByTeamMemberId ? teamMemberName(m.performedByTeamMemberId) : null,
      quantity: Math.abs(Number(m.quantity)),
      timestamp: new Date(m.createdAt),
      notes: m.notes,
    }));
    const fromUsage: Entry[] = (usageEntries ?? []).map((e, i) => ({
      key: `usage-${e.id ?? i}`,
      label: "Used",
      who: e.unattributed ? "Historical / Unattributed" : e.teamMemberId ? teamMemberName(e.teamMemberId) : null,
      quantity: Number(e.quantity),
      timestamp: e.occurredAt ? new Date(e.occurredAt) : new Date(0),
      notes: e.notes,
    }));
    return [...fromLedger, ...fromUsage].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, [ownLedgerEvents, usageEntries, teamMemberName]);

  // [B2] Whether there's anything to show at all is knowable without
  // expanding (job_part_usages is only fetched once `open`, per the
  // existing on-demand discipline) -- quantityUsed > 0 is the same signal
  // the old usage-only row used for this same purpose.
  const hasAnyActivity = ownLedgerEvents.length > 0 || Number(jobPart.quantityUsed) > 0;
  if (!hasAnyActivity) return null;

  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="py-0 pb-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          Activity
        </button>
        {open && (
          <div className="mt-1.5 ml-4 space-y-1">
            {isLoading ? (
              <Skeleton className="h-4 w-40" />
            ) : combined.length === 0 ? (
              <div className="text-xs text-muted-foreground">No activity recorded yet.</div>
            ) : (
              combined.map((e) => (
                <div key={e.key} className="flex items-center justify-between gap-4 text-xs text-muted-foreground max-w-lg">
                  <span className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{e.label}</span>
                    <span className={e.who === "Historical / Unattributed" ? "italic" : ""}>{e.who ?? "—"}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-medium text-foreground">{e.quantity}</span>
                    <span className="whitespace-nowrap">{e.timestamp.getTime() > 0 ? formatDateTime(e.timestamp) : "—"}</span>
                    {e.notes && <span className="max-w-40 truncate">{e.notes}</span>}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}

// Embeddable job-parts table + actions, scoped to one parent (Work Order or
// Technician Report), reused on both detail pages rather than duplicating
// the state-machine UI from JobPartsPage. Backend-filtered (?workOrderId=/
// ?technicianReportId=) rather than fetching every job_parts row and
// filtering client-side.
export function JobPartsSection({
  workOrderId,
  technicianReportId,
  workSessionId,
  readOnly = false,
  // [Technician report simplification, B5] Split from `readOnly` on
  // purpose: `readOnly` now governs only whether ROW actions (Return/
  // Cancel/Delete) render; this governs the "Add Job Part" affordance
  // specifically, which per the entry-point-rules round should never
  // appear here regardless of `readOnly` (Job Parts creation only happens
  // from /job-parts) -- defaults to `!readOnly` so every existing caller
  // that never passed this explicitly keeps its exact current behavior.
  allowCreate,
  title = "Job Parts",
  description = "Every technician on this job sees and works from the same list.",
  autoOpenCreate = false,
}: {
  workOrderId?: string;
  technicianReportId?: string;
  workSessionId?: string;
  readOnly?: boolean;
  allowCreate?: boolean;
  title?: string;
  description?: string;
  autoOpenCreate?: boolean;
}) {
  const canCreate = allowCreate ?? !readOnly;
  const filter = workSessionId ? { workSessionId } : workOrderId ? { workOrderId } : { technicianReportId };
  // [Ad-hoc-checkin job-parts visibility fix, Part 2] isError/error were
  // silently discarded before -- a 403 (no formal assignment AND no
  // session on this Work Order) rendered as indistinguishable from a
  // genuinely empty list ("No job parts attached"), leaving the person
  // with no idea a request had actually failed. Surfaced below instead of
  // falling into the same empty-state branch.
  const { data: jobParts, isLoading, isError, error: jobPartsError } = useJobParts(filter);
  const { data: summary } = useJobPartsSummary(!workSessionId ? workOrderId : undefined);
  const { data: teamMembers } = useTeamMembers();
  const { data: warehouses } = useJobPartWarehouses();
  const teamMemberName = (id: string) => teamMembers?.find((m) => m.id === id)?.name ?? id;
  const warehouseLabel = (id: string | null) => {
    if (!id) return "—";
    const w = warehouses?.find((w) => w.id === id);
    return w ? `${w.name} (${w.code})` : id.slice(0, 8).toUpperCase();
  };
  // [B2 -- single merged table] Fetched once here (WO-scoped, the same
  // query StockActivitySection used to run on its own) and filtered per
  // row inside ActivityDetailRow -- one network call for every row's
  // ledger events, not one per row.
  const { data: ledgerEvents } = useStockMovements(workOrderId ? { workOrderId } : undefined);
  const requestedByName = (userId: string) => teamMembers?.find((m) => m.userId === userId)?.name ?? userId.slice(0, 8).toUpperCase();
  const deleteJobPart = useDeleteJobPart();
  const [createOpen, setCreateOpen] = useState(false);
  const [actionState, setActionState] = useState<{ action: JobPartAction; jobPart: JobPart } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobPart | null>(null);
  const [cancelTarget, setCancelTarget] = useState<JobPart | null>(null);
  const cancelJobPart = useReturnJobPart(cancelTarget?.id ?? "");

  useEffect(() => {
    if (autoOpenCreate) setCreateOpen(true);
  }, [autoOpenCreate]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteJobPart.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.partName}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete job part");
    }
  };

  const handleCancelIssued = async () => {
    if (!cancelTarget) return;
    const remaining = remainingQuantity(cancelTarget);
    try {
      await cancelJobPart.mutateAsync({ quantity: remaining, warehouseId: cancelTarget.warehouseId ?? undefined });
      toast.success(`Closed out "${cancelTarget.partName}" -- ${remaining} ${cancelTarget.unit} returned`);
      setCancelTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to cancel job part");
    }
  };

  const columnCount = readOnly ? 11 : 12;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Package className="w-4 h-4 text-muted-foreground" />
            {title}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        </div>
        {canCreate && workOrderId && (
          <Button size="sm" variant="secondary" className="gap-1.5 self-start sm:self-auto" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Add Job Part
          </Button>
        )}
      </div>

      {/* [Job Parts / Work-Order-Centric Usage] "The Work Order should show
          Used = 6" -- one row per distinct part, rolled up across a planned
          + an additional line and across every technician who recorded
          usage of it, so the total here is never double-counted. A
          different, non-duplicative view from the per-line table below
          (this sums MULTIPLE lines of the same part together) -- not part
          of the Job Parts / Stock Activity merge, kept as-is. */}
      {workOrderId && summary && summary.groups.length > 0 && (
        <div className="rounded-lg border bg-primary/[0.03] overflow-hidden">
          <div className="px-4 pt-3 pb-1">
            <span className="text-sm font-medium">Material usage</span>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Part</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Used</TableHead>
                <TableHead>Returned</TableHead>
                <TableHead>Material cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.groups.map((g) => (
                <Fragment key={g.groupKey}>
                  <TableRow>
                    <TableCell className="font-medium">
                      {g.partName}
                      {g.rowCount > 1 && <span className="text-xs text-muted-foreground font-normal"> ({g.rowCount} lines)</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {g.quantityRequested} {g.unit}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{g.quantityIssued}</TableCell>
                    <TableCell className="font-medium">{g.quantityUsed}</TableCell>
                    <TableCell className="text-muted-foreground">{g.quantityReturned}</TableCell>
                    <TableCell className="font-medium">${g.materialCost.toFixed(2)}</TableCell>
                  </TableRow>
                  <AttributionRow group={g} teamMemberName={teamMemberName} />
                </Fragment>
              ))}
              <TableRow className="hover:bg-transparent border-t-2">
                <TableCell colSpan={5} className="font-semibold">
                  Total material cost
                </TableCell>
                <TableCell className="font-bold text-primary">${summary.totalMaterialCost.toFixed(2)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}

      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : isError ? (
        <ErrorState className="py-8 border-dashed">
          <ErrorStateHeader>
            <ErrorStateMedia variant="icon" />
            <ErrorStateTitle>Couldn't load Job Parts</ErrorStateTitle>
            <ErrorStateDescription>
              {jobPartsError instanceof ApiError && (jobPartsError.statusCode === 401 || jobPartsError.statusCode === 403)
                ? "You don't have access to view Job Parts here -- you're not assigned to this Work Order and haven't checked in to it."
                : jobPartsError instanceof ApiError
                  ? jobPartsError.message
                  : "Something went wrong loading this list."}
            </ErrorStateDescription>
          </ErrorStateHeader>
        </ErrorState>
      ) : (jobParts ?? []).length === 0 ? (
        <Empty className="py-8 rounded-lg border border-dashed">
          <EmptyMedia variant="icon">
            <Package className="text-muted-foreground/60" />
          </EmptyMedia>
          <EmptyTitle>No job parts attached</EmptyTitle>
          <EmptyDescription>Parts requested, issued, used, or returned for this job show up here.</EmptyDescription>
        </Empty>
      ) : (
        <div className="rounded-lg border overflow-hidden overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Part</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Req.</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Used</TableHead>
                <TableHead>Returned</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Unit Cost</TableHead>
                <TableHead>Requested By</TableHead>
                <TableHead>Last Activity</TableHead>
                {!readOnly && <TableHead className="min-w-48">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(jobParts ?? []).map((jp) => {
                const actions = displayActionsFor(jp.status);
                const remaining = remainingQuantity(jp);
                const gap = discrepancyQuantity(jp);
                const lastActivity = lastActivityAt(jp);
                const handleAction = (action: JobPartAction) => {
                  if (action === "cancel" && (jp.status === "issued" || jp.status === "used")) {
                    setCancelTarget(jp);
                    return;
                  }
                  setActionState({ action, jobPart: jp });
                };
                return (
                  <Fragment key={jp.id}>
                    <TableRow>
                      <TableCell className="font-medium">
                        {jp.partName}
                        {gap > 0 && (
                          <div className="flex items-center gap-1 text-xs text-destructive font-normal mt-0.5" title="Issued quantity doesn't match Used + Returned -- may be lost or missing">
                            <AlertTriangle className="w-3 h-3" />
                            {gap} {jp.unit} unaccounted for
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">{warehouseLabel(jp.warehouseId)}</TableCell>
                      <TableCell>
                        <StatusBadge value={jp.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {jp.quantityRequested} {jp.unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {jp.quantityIssued} {jp.unit}
                      </TableCell>
                      <TableCell className="font-medium">
                        {jp.quantityUsed} {jp.unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {jp.quantityReturned} {jp.unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {remaining} {jp.unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground">${Number(jp.unitCost).toFixed(2)}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{requestedByName(jp.createdBy)}</TableCell>
                      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{formatDateTime(lastActivity)}</TableCell>
                      {!readOnly && (
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {actions.map((action) => {
                              const isCancelOnIssued = action === "cancel" && (jp.status === "issued" || jp.status === "used");
                              return (
                                <Button
                                  key={action}
                                  size="sm"
                                  variant={action === "cancel" ? "outline" : "secondary"}
                                  disabled={isCancelOnIssued && remaining <= 0}
                                  title={isCancelOnIssued && remaining <= 0 ? "Nothing remaining to return" : undefined}
                                  onClick={() => handleAction(action)}
                                >
                                  {ACTION_LABEL[action]}
                                </Button>
                              );
                            })}
                            {canDelete(jp.status) && (
                              <Button size="icon-sm" variant="ghost" onClick={() => setDeleteTarget(jp)} title="Delete">
                                <Trash2 className="w-4 h-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                    <ActivityDetailRow jobPart={jp} ledgerEvents={ledgerEvents ?? []} teamMemberName={teamMemberName} colSpan={columnCount} />
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {canCreate && workOrderId && (
        <CreateJobPartDialog open={createOpen} onOpenChange={setCreateOpen} workOrderId={workOrderId} workSessionId={workSessionId} />
      )}
      {!readOnly && (
        <>
          <JobPartActionDialog action={actionState?.action ?? null} jobPart={actionState?.jobPart ?? null} open={!!actionState} onOpenChange={(open) => !open && setActionState(null)} />
          <ConfirmDialog
            open={!!deleteTarget}
            onOpenChange={(open) => !open && setDeleteTarget(null)}
            title={`Delete "${deleteTarget?.partName}"?`}
            description="Only allowed while this line is still Planned, Requested, or Cancelled."
            confirmLabel="Delete"
            destructive
            loading={deleteJobPart.isPending}
            onConfirm={handleDelete}
          />
          <ConfirmDialog
            open={!!cancelTarget}
            onOpenChange={(open) => !open && setCancelTarget(null)}
            title={`Cancel "${cancelTarget?.partName}"?`}
            description={cancelTarget ? `Returns the remaining ${remainingQuantity(cancelTarget)} ${cancelTarget.unit} all at once and closes this line out.` : ""}
            confirmLabel="Cancel Line"
            destructive
            loading={cancelJobPart.isPending}
            onConfirm={handleCancelIssued}
          />
        </>
      )}
    </div>
  );
}
