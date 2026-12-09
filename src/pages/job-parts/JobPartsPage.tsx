import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Search, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { Button } from "@/components/ui/button.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { JobPartsSection } from "@/components/shared/JobPartsSection.tsx";
import { useWorkOrders } from "@/api/work-orders.ts";
import { useProjects } from "@/api/projects.ts";
import { jobPartsSummaryQuery } from "@/api/job-parts.ts";
import { ApiError } from "@/api/client.ts";

// [Technician-report flow redesign + layout fixes, Part 4] Replaces the old
// card-grid Work Order picker (v61) with a table grouped by Work Order --
// one row per WO with minimal summary columns, expanding INLINE (not
// navigating away) to the itemized job-parts list. Per the task's own
// instruction, the expanded content reuses JobPartsSection.tsx as-is
// (exactly the same write-enabled, Work-Order-scoped view WorkOrderDetailPage
// already embeds) rather than a new renderer -- no duplicated Request/Issue/
// Use/Return/Delete logic. Visibility/RBAC is still entirely inherited from
// useWorkOrders(), unchanged from before.
export default function JobPartsPage() {
  const { data: workOrders, isLoading, isError, error, refetch } = useWorkOrders();
  const { data: projects } = useProjects();
  const projectName = (projectId: string) => projects?.find((p) => p.id === projectId)?.name ?? projectId;

  // [Entry-point rules -- deep link] WorkOrderDetailPage.tsx and
  // TechnicianReportDetailPage.tsx no longer embed their own "Add Job
  // Part" affordance (Job Parts creation removed from everywhere except
  // /job-parts); instead they link here with ?workOrderId=...&openAdd=true
  // so the person lands with that Work Order's row already expanded, not
  // having to re-find it in the table below. openAdd also tells
  // JobPartsSection (via autoOpenCreate) to open the Add Job Part dialog
  // immediately, rather than requiring a second click after already being
  // sent here specifically to add one.
  const [searchParams] = useSearchParams();
  const deepLinkWorkOrderId = searchParams.get("workOrderId") ?? undefined;
  const openAdd = searchParams.get("openAdd") === "true";

  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!workOrders) return [];
    const q = search.trim().toLowerCase();
    if (!q) return workOrders;
    return workOrders.filter((w) => w.number.toLowerCase().includes(q) || w.title.toLowerCase().includes(q));
  }, [workOrders, search]);

  // Same per-Work-Order summary read model as before (GET /job-parts/summary
  // ?workOrderId=), used here only for the row's own count/Issued/Used
  // columns -- the expanded JobPartsSection fetches its own detail
  // independently once opened.
  const summaryResults = useQueries({ queries: filtered.map((w) => jobPartsSummaryQuery(w.id)) });
  const summaryByWorkOrder = useMemo(() => {
    const map = new Map<string, { partsCount: number; issued: number; used: number }>();
    filtered.forEach((w, i) => {
      const data = summaryResults[i]?.data;
      if (!data) return;
      map.set(w.id, {
        partsCount: data.groups.reduce((sum, g) => sum + g.rowCount, 0),
        issued: data.groups.reduce((sum, g) => sum + g.quantityIssued, 0),
        used: data.groups.reduce((sum, g) => sum + g.quantityUsed, 0),
      });
    });
    return map;
  }, [filtered, summaryResults]);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // [Entry-point rules -- deep link] Auto-expand the linked Work Order's
  // row once the list has loaded and it's confirmed to be a real one --
  // runs once workOrders arrives (not on every render), and only adds
  // (never removes) so it doesn't fight a person who's already expanded
  // other rows themselves.
  useEffect(() => {
    if (!deepLinkWorkOrderId || !workOrders) return;
    if (!workOrders.some((w) => w.id === deepLinkWorkOrderId)) return;
    setExpanded((prev) => (prev.has(deepLinkWorkOrderId) ? prev : new Set(prev).add(deepLinkWorkOrderId)));
  }, [deepLinkWorkOrderId, workOrders]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader title="Job Parts" description="Project → Work Order → Job Parts. Expand a Work Order to request, issue, use, or return its parts." />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by Work Order number or title..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent>
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load work orders</ErrorStateTitle>
                <ErrorStateDescription>{error instanceof ApiError ? error.message : "Check that ems-backend is running."}</ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ClipboardList />
                </EmptyMedia>
                <EmptyTitle>No work orders found</EmptyTitle>
                <EmptyDescription>{search ? "Try a different search." : "You have no Work Orders to show Job Parts for yet."}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Work Order</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Job Parts</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Used</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((wo) => {
                  const summary = summaryByWorkOrder.get(wo.id);
                  const isOpen = expanded.has(wo.id);
                  return (
                    <Fragment key={wo.id}>
                      <TableRow className="cursor-pointer" onClick={() => toggle(wo.id)}>
                        <TableCell>{isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}</TableCell>
                        <TableCell className="font-medium">
                          <div>{wo.number}</div>
                          <div className="text-xs text-muted-foreground font-normal truncate max-w-xs">{wo.title}</div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{projectName(wo.projectId)}</TableCell>
                        <TableCell>
                          <StatusBadge value={wo.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">{summary ? summary.partsCount : <Skeleton className="h-3 w-6" />}</TableCell>
                        <TableCell className="text-muted-foreground">{summary ? summary.issued : <Skeleton className="h-3 w-6" />}</TableCell>
                        <TableCell className="text-muted-foreground">{summary ? summary.used : <Skeleton className="h-3 w-6" />}</TableCell>
                      </TableRow>
                      {isOpen && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={7} className="bg-muted/20 p-4 sm:p-6">
                            <JobPartsSection workOrderId={wo.id} autoOpenCreate={openAdd && wo.id === deepLinkWorkOrderId} />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
