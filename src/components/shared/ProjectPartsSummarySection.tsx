import { Fragment, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, PackageSearch } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "@/components/ui/empty.tsx";
import { jobPartsSummaryQuery, jobPartsListQuery, type JobPart, type JobPartSummaryGroup } from "@/api/job-parts.ts";
import { useTeamMembers } from "@/api/team-members.ts";

// [v55 -- Project-level Parts, Stock Activity, Cost & Sales Aggregation]
//
// Data source investigation (see PROGRESS_LOG.md v55 for the full
// write-up): Material Cost and Selling Price are NOT recomputed here --
// both are summed straight from operations.job_parts' own already-
// authoritative, already-used fields (unit_cost/total_cost and
// unit_sell_price/total_customer_price, both quantity_used-based GENERATED
// columns), via the exact same GET /job-parts/summary?workOrderId= read
// model WorkOrderDetailPage.tsx's "Material usage" table already uses
// (v46/v48). The sales.quotation_lines/invoice_lines module was inspected
// and confirmed to carry NO foreign key back to operations.job_parts or
// .work_orders (only item_id + its own document id) -- there is no
// reliable way to trace "this specific job_parts material" to a specific
// sales document line, so that module is deliberately NOT used as a price
// source here; using it would mean guessing a linkage that doesn't exist
// in the schema, which the task explicitly forbids. job_parts.unit_cost/
// unit_sell_price are snapshotted at line-creation time (defaulting from
// inventory.items, but independently overridable per line) -- this is the
// historically-accurate per-line price, not "today's live catalog price,"
// which is why inventory.items' own pricing columns are also not read
// directly here.
//
// Aggregation happens entirely client-side, across every Work Order
// belonging to the Project the caller is authorized to see (the same
// already-permission-scoped list ProjectDetailPage.tsx already builds) --
// one already-correct per-Work-Order summary per WO (useQueries, parallel,
// no new backend endpoint), merged by the summary's own groupKey. No
// business logic is re-derived: every quantity/cost/price total merged
// here is a straight sum of numbers the backend already computed
// correctly; only Gross Profit/Margin are computed here (from those
// already-correct sums), since no derived-profit field exists anywhere in
// the schema.
export type MergedPartGroup = {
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
  salesValue: number;
  unattributedUsage: number;
  usageByTechnician: { teamMemberId: string; quantity: number }[];
  rowCount: number;
};

function mergeGroups(groupLists: JobPartSummaryGroup[][]): MergedPartGroup[] {
  const merged = new Map<string, MergedPartGroup>();
  for (const groups of groupLists) {
    for (const g of groups) {
      let m = merged.get(g.groupKey);
      if (!m) {
        m = {
          groupKey: g.groupKey,
          itemId: g.itemId,
          partName: g.partName,
          partNo: g.partNo,
          unit: g.unit,
          quantityRequested: 0,
          quantityIssued: 0,
          quantityUsed: 0,
          quantityReturned: 0,
          materialCost: 0,
          salesValue: 0,
          unattributedUsage: 0,
          usageByTechnician: [],
          rowCount: 0,
        };
        merged.set(g.groupKey, m);
      }
      m.quantityRequested += g.quantityRequested;
      m.quantityIssued += g.quantityIssued;
      m.quantityUsed += g.quantityUsed;
      m.quantityReturned += g.quantityReturned;
      m.materialCost += g.materialCost;
      m.salesValue += g.customerPrice;
      m.unattributedUsage += g.unattributedUsage;
      m.rowCount += g.rowCount;
      for (const u of g.usageByTechnician) {
        const existing = m.usageByTechnician.find((x) => x.teamMemberId === u.teamMemberId);
        if (existing) existing.quantity += u.quantity;
        else m.usageByTechnician.push({ ...u });
      }
    }
  }
  return [...merged.values()];
}

// "Never divide by zero... clearly distinguish missing price/cost from
// zero" -- null means "not meaningful" (e.g. margin on zero sales value),
// rendered as "—", never 0%/NaN%/Infinity%.
function marginPercent(salesValue: number, grossProfit: number): number | null {
  if (salesValue === 0) return null;
  return (grossProfit / salesValue) * 100;
}

// [v56 -- root-cause fix] Same groupKey composition JobPartService.
// summaryForWorkOrder() uses server-side (job-parts.service.ts:
// `row.itemId ?? \`custom:${row.partName}|${row.partNo ?? ''}\``) --
// replicated here only to key raw job_parts rows the same way the summary
// endpoint's own groups are keyed, so the two can be joined client-side.
function groupKeyFor(jp: Pick<JobPart, "itemId" | "partName" | "partNo">): string {
  return jp.itemId ?? `custom:${jp.partName}|${jp.partNo ?? ""}`;
}

// [v56 -- root-cause fix] The bug: Unit Cost/Unit Selling Price were
// previously derived as materialCost/quantityUsed, which silently becomes
// null (rendered "—") for any item with quantityUsed=0 -- even though
// operations.job_parts.unit_cost/unit_sell_price are real, non-null,
// directly-known values on every row regardless of how much has been
// consumed (confirmed live: e.g. "Alternator Serpentine Belt 6PK1190" has
// unit_cost=14.30 in the DB with quantity_used=0.000, so materialCost is
// correctly $0 but the OLD code showed "—" for Unit Cost too, looking like
// missing/broken data instead of "a real $14.30 part that hasn't been
// consumed yet"). Per the task's explicit instruction ("do not calculate
// unit prices from an already-aggregated total if the original Job Part
// unit prices are available"), this reads the actual unit_cost/
// unit_sell_price off the real contributing job_parts rows instead --
// direct value when every contributing row agrees, a quantity-requested-
// weighted average (never zero for an existing row, unlike quantityUsed)
// only when rows genuinely differ (e.g. a price changed between a
// "planned" and a later "additional" line for the same item).
function deriveUnitPrices(rows: JobPart[]): { unitCost: number; unitSellPrice: number } {
  const costs = rows.map((r) => Number(r.unitCost));
  const prices = rows.map((r) => Number(r.unitSellPrice));
  const totalRequested = rows.reduce((sum, r) => sum + Number(r.quantityRequested), 0);
  const weightedAverage = (values: number[]) => {
    if (totalRequested > 0) {
      return rows.reduce((sum, r, i) => sum + values[i] * Number(r.quantityRequested), 0) / totalRequested;
    }
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  };
  return {
    unitCost: new Set(costs).size === 1 ? costs[0] : weightedAverage(costs),
    unitSellPrice: new Set(prices).size === 1 ? prices[0] : weightedAverage(prices),
  };
}

function money(n: number): string {
  return `$${n.toFixed(2)}`;
}

function DetailRow({ group, teamMemberName, colSpan }: { group: MergedPartGroup; teamMemberName: (id: string) => string; colSpan: number }) {
  const [open, setOpen] = useState(false);
  const attributionCount = group.usageByTechnician.length + (group.unattributedUsage > 0 ? 1 : 0);
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="py-0 pb-2">
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          Requested {group.quantityRequested} · Issued {group.quantityIssued} · Returned {group.quantityReturned}
          {attributionCount > 0 && ` · ${attributionCount} technician${attributionCount > 1 ? "s" : ""}`}
          {group.rowCount > 1 && ` · ${group.rowCount} lines across this Project's Work Orders`}
        </button>
        {open && attributionCount > 0 && (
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

export function ProjectPartsSummarySection({ workOrderIds }: { workOrderIds: string[] }) {
  const summaryResults = useQueries({ queries: workOrderIds.map((id) => jobPartsSummaryQuery(id)) });
  // [v56] Raw per-row job_parts rows (unit_cost/unit_sell_price live only
  // here, not on the summary endpoint's aggregated groups) -- fetched
  // alongside the summary, not instead of it: quantities/materialCost/
  // salesValue/attribution still come exclusively from the summary
  // endpoint's own already-correct aggregation, unchanged from v55.
  const listResults = useQueries({ queries: workOrderIds.map((id) => jobPartsListQuery({ workOrderId: id })) });
  const { data: teamMembers } = useTeamMembers();
  const teamMemberName = (id: string) => teamMembers?.find((m) => m.id === id)?.name ?? id;

  const isLoading = workOrderIds.length > 0 && (summaryResults.some((r) => r.isLoading) || listResults.some((r) => r.isLoading));
  // Query errors are filtered out rather than surfaced as a page-level
  // error -- by construction every Work Order in workOrderIds already came
  // from the caller's own permission-scoped useWorkOrders() list (see
  // ProjectDetailPage.tsx), so a per-WO summary call failing here would
  // mean the same caller's authorization changed mid-session, not a normal
  // case; matches this codebase's existing convention of not adding new
  // error-state UI to embedded summary sections (v53/v54).
  const groupLists = useMemo(() => summaryResults.filter((r) => r.data).map((r) => r.data!.groups), [summaryResults]);
  const merged = useMemo(() => mergeGroups(groupLists), [groupLists]);

  const rowsByGroupKey = useMemo(() => {
    const map = new Map<string, JobPart[]>();
    for (const r of listResults) {
      for (const jp of r.data ?? []) {
        const key = groupKeyFor(jp);
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(jp);
      }
    }
    return map;
  }, [listResults]);

  const totalMaterialCost = merged.reduce((sum, g) => sum + g.materialCost, 0);
  const totalSalesValue = merged.reduce((sum, g) => sum + g.salesValue, 0);
  const totalGrossProfit = totalSalesValue - totalMaterialCost;
  const overallMargin = marginPercent(totalSalesValue, totalGrossProfit);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <PackageSearch className="w-4 h-4 text-muted-foreground" />
          Parts &amp; Material Cost
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Aggregated across every Work Order on this Project. Material Cost and Selling Price are the actual per-line values recorded on each Job Part, not today's catalog
          price.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : merged.length === 0 ? (
        <Empty className="py-8 rounded-lg border border-dashed">
          <EmptyMedia variant="icon">
            <PackageSearch className="text-muted-foreground/60" />
          </EmptyMedia>
          <EmptyTitle>No material usage yet</EmptyTitle>
          <EmptyDescription>Parts used across this Project's Work Orders will summarize here.</EmptyDescription>
        </Empty>
      ) : (
        <div className="rounded-lg border overflow-hidden overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Item</TableHead>
                <TableHead>Qty Used</TableHead>
                <TableHead>Unit Cost</TableHead>
                <TableHead>Material Cost</TableHead>
                <TableHead>Unit Selling Price</TableHead>
                <TableHead>Sales Value</TableHead>
                <TableHead>Gross Profit</TableHead>
                <TableHead>Margin %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {merged.map((g) => {
                const grossProfit = g.salesValue - g.materialCost;
                const margin = marginPercent(g.salesValue, grossProfit);
                // [v56] Unit Cost/Unit Selling Price now read from the
                // actual contributing job_parts rows' own unit_cost/
                // unit_sell_price (direct value when they agree, a
                // requested-quantity-weighted average only when they
                // genuinely differ) -- never derived from materialCost/
                // quantityUsed, which silently went to "—" for any item
                // not yet consumed even though its real unit price is
                // always known. materialCost/salesValue themselves are
                // untouched -- still the exact sum from the summary
                // endpoint, never recomputed from these unit prices.
                const contributingRows = rowsByGroupKey.get(g.groupKey) ?? [];
                const unitPrices = contributingRows.length > 0 ? deriveUnitPrices(contributingRows) : null;
                return (
                  <Fragment key={g.groupKey}>
                    <TableRow>
                      <TableCell className="font-medium">
                        {g.partName}
                        {g.rowCount > 1 && <span className="text-xs text-muted-foreground font-normal"> ({g.rowCount} lines)</span>}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {g.quantityUsed} {g.unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{unitPrices ? money(unitPrices.unitCost) : "—"}</TableCell>
                      <TableCell className="font-medium">{money(g.materialCost)}</TableCell>
                      <TableCell className="text-muted-foreground">{unitPrices ? money(unitPrices.unitSellPrice) : "—"}</TableCell>
                      <TableCell className="font-medium">{money(g.salesValue)}</TableCell>
                      <TableCell className={grossProfit < 0 ? "text-destructive font-medium" : "font-medium text-emerald-600 dark:text-emerald-400"}>{money(grossProfit)}</TableCell>
                      <TableCell className="text-muted-foreground">{margin !== null ? `${margin.toFixed(1)}%` : "—"}</TableCell>
                    </TableRow>
                    <DetailRow group={g} teamMemberName={teamMemberName} colSpan={8} />
                  </Fragment>
                );
              })}
              <TableRow className="hover:bg-transparent border-t-2">
                <TableCell colSpan={3} className="font-semibold">
                  Totals
                </TableCell>
                <TableCell className="font-bold">{money(totalMaterialCost)}</TableCell>
                <TableCell />
                <TableCell className="font-bold">{money(totalSalesValue)}</TableCell>
                <TableCell className={totalGrossProfit < 0 ? "text-destructive font-bold" : "font-bold text-primary"}>{money(totalGrossProfit)}</TableCell>
                <TableCell className="font-bold">{overallMargin !== null ? `${overallMargin.toFixed(1)}%` : "—"}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
