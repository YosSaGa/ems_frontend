// Maps to /job-parts -- operations.job_parts in database/schema.sql. A
// proper state machine, enforced by DB triggers
// (operations.enforce_job_part_status_transition,
// operations.protect_job_part_delete) -- this module encodes the exact same
// rules so the UI only ever offers a legal next action, but the backend
// remains the actual authority (an illegal call still comes back as a 400).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiError } from "./client.ts";

export type JobPartStatus = "planned" | "requested" | "issued" | "used" | "returned" | "cancelled";
export type JobPartSource = "planned" | "additional";

export type JobPart = {
  id: string;
  workOrderId: string | null;
  technicianReportId: string | null;
  // [Session-scoped job parts] Which hr.work_sessions this line was
  // requested/issued during -- auto-set server-side when the creator had
  // an active session on the same Work Order, or explicit when the
  // creator (e.g. the report page) already knows the exact session.
  // Nullable: a job part created with no active session context (planning
  // ahead, or an admin acting outside any session) legitimately has none.
  workSessionId: string | null;
  itemId: string | null;
  partName: string;
  partNo: string | null;
  unit: string;
  source: JobPartSource;
  status: JobPartStatus;
  quantityPlanned: string | null;
  quantityRequested: string;
  quantityIssued: string;
  quantityUsed: string;
  quantityReturned: string;
  unitCost: string;
  unitSellPrice: string;
  totalCost: string | null;
  totalCustomerPrice: string | null;
  requestedBy: string | null;
  issuedBy: string | null;
  requestedAt: string | null;
  issuedAt: string | null;
  usedAt: string | null;
  returnedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  // [v64 — Job Parts Stock Integration] The warehouse stock was issued
  // from (and is returned to) -- null for a custom (non-catalog) Job
  // Part, and null for a legacy row issued before this column existed
  // (never backfilled/guessed). Set once, at Issue time; Return reuses it
  // automatically.
  warehouseId: string | null;
};

export type CreateJobPartInput = {
  workOrderId?: string;
  technicianReportId?: string;
  // [Session-scoped job parts] Explicit override for the backend's
  // "creator has an active session on this Work Order right now"
  // auto-detection -- used when the caller already knows the exact
  // session (the report page, which knows it even after checkout, when
  // there's no longer an active session to auto-detect). Omit it
  // everywhere else and let the backend auto-detect.
  workSessionId?: string;
  itemId?: string;
  partName?: string;
  partNo?: string;
  unit?: string;
  source: JobPartSource;
  quantityPlanned?: number;
  quantityRequested: number;
  unitCost?: number;
  unitSellPrice?: number;
  requestedBy?: string;
  createdBy: string;
  // [Explicit plan-time warehouse] Only meaningful (and required client-side)
  // when workOrderId is set -- ems-backend only reserves stock when
  // workOrderId/itemId/warehouseId are all present, matching the same
  // eligibility condition used throughout that stock-reservations flow. A
  // Job Part linked only to a technicianReportId never reserves stock and
  // never needs this.
  warehouseId?: string;
};

// [Explicit plan-time warehouse] One entry from GET /job-parts/warehouses --
// a thin ems-backend proxy to inventory_sys's own warehouse listing,
// filtered to active-only (see InventoryClientService.listWarehouses(),
// ems-backend). Deliberately NOT the same type/endpoint as api/warehouses.ts'
// Warehouse (which reads inventory.warehouses directly from the shared DB,
// a v64-era pattern that predates the inventory_sys HTTP boundary) -- this
// one goes through the real service boundary instead, per this round's task.
export type JobPartWarehouseOption = {
  id: string;
  name: string;
  code: string;
  status: string;
};

// operations.enforce_job_part_status_transition's exact allow-list --
// (OLD, NEW) pairs are the only legal moves. 'used' and 'returned' outcomes
// of the same action name below always exist because Issue can lead
// straight to Returned too (issued -> returned is legal, skipping "used" --
// e.g. an issued part that was never actually used gets sent back).
type Action = "request" | "issue" | "use" | "return" | "cancel";

const VALID_ACTIONS: Record<JobPartStatus, Action[]> = {
  planned: ["request", "cancel"],
  requested: ["issue", "cancel"],
  issued: ["use", "return"],
  used: ["return"],
  returned: [],
  cancelled: [],
};

export function validActionsFor(status: JobPartStatus): Action[] {
  return VALID_ACTIONS[status];
}

// [Entry-point rules -- Job Parts action reduction] "A job part's available
// actions should be just Return and Cancel." The redesigned minimal-input
// create flow (CreateJobPartDialog) now creates AND issues a job part in
// one step, so every row created through it lands directly in 'issued' --
// Request/Issue/Use never appear as separate buttons for it. This is what
// JobPartsSection actually renders: for an issued/used row (the normal
// case going forward), just Return (a combined Use+Return dialog -- see
// JobPartActionDialog) and Cancel (return the full remaining quantity at
// once, closing it out -- see remainingQuantity below). A row still
// sitting in planned/requested -- unreachable via the new create flow, but
// not retroactively migrated -- keeps its existing legal actions
// (Request/Issue, Cancel) instead of being silently stranded with no way
// to move forward; VALID_ACTIONS above (the DB trigger's real allow-list)
// is still what's authoritative for what's LEGAL, this just narrows what's
// DISPLAYED for the two statuses the new flow actually produces.
// Never includes "use" -- 'issued'/'used' explicitly return the reduced
// two-action set below, and 'planned'/'requested"'s own VALID_ACTIONS
// entries never contained "use" in the first place (only issued/used rows
// ever could, per the DB trigger's allow-list) -- narrowed at the type
// level so callers (JobPartActionDialog's JobPartAction type, which
// dropped "use") don't need a runtime check to prove it.
export function displayActionsFor(status: JobPartStatus): Exclude<Action, "use">[] {
  if (status === "issued" || status === "used") return ["return", "cancel"];
  return VALID_ACTIONS[status].filter((a): a is Exclude<Action, "use"> => a !== "use");
}

// [Entry-point rules -- Return flow discrepancy check] Any return() call
// sets status to the terminal 'returned' (VALID_ACTIONS.returned === [] --
// no further action is ever possible on the row again), so the moment a
// row reaches 'returned', quantity_issued - quantity_used - quantity_returned
// is a PERMANENT shortfall, not a snapshot that might still resolve later.
// The DB's chk_job_parts_used_returned_within_issued constraint already
// guarantees this is never negative -- a positive value here means some of
// what was issued was neither used nor sent back (lost/missing stock).
export function discrepancyQuantity(jp: JobPart): number {
  if (jp.status !== "returned") return 0;
  const gap = Number(jp.quantityIssued) - Number(jp.quantityUsed) - Number(jp.quantityReturned);
  return gap > 0 ? gap : 0;
}

// operations.protect_job_part_delete: only planned/requested/cancelled rows
// (nothing has moved stock yet) may be hard-deleted.
export function canDelete(status: JobPartStatus): boolean {
  return status === "planned" || status === "requested" || status === "cancelled";
}

// [Job Parts / Actual Usage] One rollup group per (part, across every
// job_parts row that references it for this Work Order) -- correctly sums
// a "planned" row and a separately-created "additional" row for the same
// part, and every technician's own row if more than one recorded usage of
// it, into one Issued/Used/Returned/cost total. Material cost is the sum
// of each underlying row's own GENERATED total_cost (quantity_used *
// unit_cost), never a group-level quantity times a single price -- see
// JobPartService.summaryForWorkOrder (ems-backend).
export type JobPartSummaryGroup = {
  groupKey: string;
  itemId: string | null;
  partName: string;
  partNo: string | null;
  unit: string;
  quantityRequested: number;
  quantityIssued: number;
  quantityUsed: number;
  quantityReturned: number;
  materialCost: number;
  customerPrice: number;
  rowCount: number;
  rowIds: string[];
  // [Job Parts / Work-Order-Centric Usage] "Optionally show the
  // attribution: Technician A -- 2, Technician B -- 3, Technician C -- 1."
  usageByTechnician: { teamMemberId: string; quantity: number }[];
  // [Phase 4 -- Work-Order-centric Use Parts view] Portion of this group's
  // quantityUsed with no operations.job_part_usages row behind it at all --
  // exclusively the pre-v31 legacy pattern (PROGRESS_LOG.md v50's audit:
  // 17 such rows, none Work-Order-misattributed). Never split across a
  // guessed technician; always the honest remainder so
  // usageByTechnician + unattributedUsage === quantityUsed exactly.
  unattributedUsage: number;
};

// [Phase 4 -- Work-Order-centric Use Parts view] One entry in a single Job
// Part's usage history, from GET /job-parts/:id/usage-breakdown -- either a
// real, attributed operations.job_part_usages row, or (when a row's
// quantityUsed > 0 with zero usage rows behind it -- the pre-v31 legacy
// pattern) a single synthetic marker with no technician identity. Never
// invented client-side; this shape is exactly what the backend computed.
export type JobPartUsageEntry = {
  id: string | null;
  jobPartId: string;
  teamMemberId: string | null;
  quantity: number;
  occurredAt: string | null;
  notes: string | null;
  unattributed: boolean;
};

// [Job Parts / Work-Order-Centric Usage] One row per technician's own
// contribution to a shared job_parts line's quantity_used -- the full
// event log behind a JobPartSummaryGroup's usageByTechnician totals.
export type JobPartUsage = {
  id: string;
  jobPartId: string;
  teamMemberId: string;
  quantity: string;
  notes: string | null;
  occurredAt: string;
  createdAt: string;
  createdBy: string;
};

export type JobPartWorkOrderSummary = {
  workOrderId: string;
  groups: JobPartSummaryGroup[];
  totalMaterialCost: number;
  totalCustomerPrice: number;
};

export type JobPartsFilter = { workOrderId?: string; technicianReportId?: string; workSessionId?: string };

const JOB_PARTS_KEY = ["job-parts"] as const;

function toQuery(filter?: JobPartsFilter): string {
  if (!filter) return "";
  const params = new URLSearchParams();
  if (filter.workOrderId) params.set("workOrderId", filter.workOrderId);
  if (filter.technicianReportId) params.set("technicianReportId", filter.technicianReportId);
  if (filter.workSessionId) params.set("workSessionId", filter.workSessionId);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// [v56 -- Project Parts Summary unit-price fix] Shared query-options
// builder, same reasoning as jobPartsSummaryQuery below -- lets
// ProjectPartsSummarySection fetch one Work Order's raw job_parts rows at
// a time via useQueries, sharing its cache/queryKey with useJobParts.
export function jobPartsListQuery(filter?: JobPartsFilter) {
  return {
    queryKey: [...JOB_PARTS_KEY, filter] as const,
    queryFn: () => apiClient.get<JobPart[]>(`/job-parts${toQuery(filter)}`),
  };
}

// [Ad-hoc-checkin job-parts visibility fix, Part 2] A 401/403 here is
// never going to succeed on retry (it's a real "you're not allowed to see
// this" answer, not a transient failure) -- the app-wide default (1
// retry, main.tsx) would otherwise delay isError from showing by one
// extra round trip for exactly the error this fix exists to surface
// quickly. Scoped to this one hook, not a global retry-policy change.
export function useJobParts(filter?: JobPartsFilter) {
  return useQuery({
    ...jobPartsListQuery(filter),
    retry: (failureCount, error) => (error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403) ? false : failureCount < 1),
  });
}

// [v55 -- Project-level Parts/Cost aggregation] Shared query-options
// builder so a single Work Order view (useJobPartsSummary below) and a
// multi-Work-Order aggregate (ProjectPartsSummarySection, via React
// Query's own useQueries) fetch this exact same, already-correct
// GET /job-parts/summary?workOrderId= read model through one definition --
// same queryKey shape (so results are cache-shared, not duplicated
// network traffic if a WO was already viewed elsewhere), same fetch logic,
// no business logic re-derived for the Project case.
export function jobPartsSummaryQuery(workOrderId: string) {
  return {
    queryKey: [...JOB_PARTS_KEY, "summary", workOrderId] as const,
    queryFn: () => apiClient.get<JobPartWorkOrderSummary>(`/job-parts/summary?workOrderId=${workOrderId}`),
  };
}

export function useJobPartsSummary(workOrderId: string | undefined) {
  return useQuery({
    ...jobPartsSummaryQuery(workOrderId ?? ""),
    enabled: !!workOrderId,
  });
}

// [Job Parts / Work-Order-Centric Usage] On-demand attribution history for
// one job_parts row -- fetched only when a technician expands "show who
// used this," not eagerly loaded everywhere.
export function useJobPartUsages(jobPartId: string | undefined) {
  return useQuery({
    queryKey: [...JOB_PARTS_KEY, jobPartId, "usages"],
    queryFn: () => apiClient.get<JobPartUsage[]>(`/job-parts/${jobPartId}/usages`),
    enabled: !!jobPartId,
  });
}

// [Phase 4 -- Work-Order-centric Use Parts view] Read model behind the
// expandable "Used By / Technician Usage" detail on a Work Order's Job
// Parts table. `enabled` lets callers wire this to "only fetch once
// expanded" (see JobPartsSection.tsx) -- same on-demand discipline
// useJobPartUsages already established, just for the richer breakdown
// that also fills in "Historical / Unattributed" for legacy rows.
export function useJobPartUsageBreakdown(jobPartId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...JOB_PARTS_KEY, jobPartId, "usage-breakdown"],
    queryFn: () => apiClient.get<JobPartUsageEntry[]>(`/job-parts/${jobPartId}/usage-breakdown`),
    enabled: !!jobPartId && enabled,
  });
}

function invalidateJobPartsAndStock(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: JOB_PARTS_KEY });
  // issue/return post a row to inventory.stock_ledger (items module's own
  // QOH read model can also shift, if the movement ever carries a real
  // warehouseId) -- refresh both rather than guessing the new state.
  void queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
  void queryClient.invalidateQueries({ queryKey: ["items"] });
}

// [Explicit plan-time warehouse] Real warehouses for the required dropdown
// shown when planning a Job Part against a Work Order -- see
// CreateJobPartDialog.tsx. A separate query key/endpoint from
// api/warehouses.ts's useWarehouses() on purpose (see JobPartWarehouseOption's
// own comment).
export function useJobPartWarehouses() {
  return useQuery({
    queryKey: [...JOB_PARTS_KEY, "warehouses"],
    queryFn: () => apiClient.get<JobPartWarehouseOption[]>("/job-parts/warehouses"),
  });
}

export function useCreateJobPart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateJobPartInput) => apiClient.post<JobPart>("/job-parts", input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: JOB_PARTS_KEY }),
  });
}

export function useRequestJobPart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantityRequested?: number }) => apiClient.post<JobPart>(`/job-parts/${id}/request`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: JOB_PARTS_KEY }),
  });
}

// [v64 — Job Parts Stock Integration] warehouseId is required by the
// backend for a catalog-linked Job Part's FIRST issuance (a top-up reuses
// whatever warehouse the line already has, and the backend rejects a
// conflicting one) -- optional here at the type level since a custom
// (non-catalog) Job Part never needs it and the caller (JobPartActionDialog)
// already knows which case it's in before submitting.
export function useIssueJobPart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantity: number; issuedBy?: string; warehouseId?: string }) => apiClient.post<JobPart>(`/job-parts/${id}/issue`, input),
    onSuccess: () => invalidateJobPartsAndStock(queryClient),
  });
}

// [Job Parts / Work-Order-Centric Usage] teamMemberId/createdBy are now
// required -- every use() call is attributed to whoever recorded it (see
// UseJobPartDto, ems-backend), so "who" is no longer optional metadata.
export function useUseJobPart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantity: number; teamMemberId: string; notes?: string; createdBy: string }) => apiClient.post<JobPart>(`/job-parts/${id}/use`, input),
    onSuccess: () => invalidateJobPartsAndStock(queryClient),
  });
}

// [v64 — Job Parts Stock Integration] warehouseId is normally unused --
// the backend reuses the Job Part's own stored warehouse automatically.
// It's only actually required for a legacy row with no recorded warehouse
// (see JobPartActionDialog.tsx, which only shows the selector in that
// one case).
export function useReturnJobPart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantity: number; issuedBy?: string; warehouseId?: string }) => apiClient.post<JobPart>(`/job-parts/${id}/return`, input),
    onSuccess: () => invalidateJobPartsAndStock(queryClient),
  });
}

export function useCancelJobPart(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<JobPart>(`/job-parts/${id}/cancel`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: JOB_PARTS_KEY }),
  });
}

export function useDeleteJobPart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/job-parts/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: JOB_PARTS_KEY }),
  });
}
