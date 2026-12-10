import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HardHat, Plus, Search, MoreHorizontal, Pencil, Trash2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { useTechnicianReports, useDeleteTechnicianReport, type TechnicianReport } from "@/api/technician-reports.ts";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { useMyTeamMember } from "@/api/team-members.ts";
import { ApiError } from "@/api/client.ts";
import { formatDateTime } from "@/lib/datetime.ts";

// [v17 -- Technician Reports visibility/read-only] One page, role-aware,
// per the brief's own "do not create a separate duplicate report module."
// The backend already filters GET /technician-reports to only the caller's
// own reports for anyone without technician_reports.update (Staff, the
// "Technician" role here) -- so this page needs no client-side filtering
// for that part, only to hide the actions a technician isn't allowed to
// take (Edit/Delete) and to frame the page as "My Reports" instead of a
// company-wide browser. Admin/HR (anyone holding technician_reports.update)
// see the exact same page with full management capability, unchanged.
const ALL = "__all__";

export default function TechnicianReportsPage() {
  const navigate = useNavigate();
  const { data: reports, isLoading, isError, error, refetch } = useTechnicianReports();
  const deleteReport = useDeleteTechnicianReport();
  const { hasPermission } = useCurrentUser();
  const { me } = useMyTeamMember();
  // [Self-service draft editing] canEdit here keeps its old meaning for
  // page framing/scope (does this caller see every report, or only their
  // own -- unchanged, still exactly technician_reports.update, since Part
  // 2 only widened UPDATE authorization, not the existing GET /technician-
  // reports scoping). Per-row edit visibility is separate: canEditRow adds
  // rule (b) from TechnicianReportController.update -- a technician may
  // still edit their OWN report while its status is 'draft'. Delete stays
  // admin-only (technician_reports.delete), untouched -- this task only
  // asked to widen editing.
  const canEdit = hasPermission("technician_reports.update");
  const canDeleteAny = hasPermission("technician_reports.delete");
  const canEditRow = (r: TechnicianReport) => canEdit || (!!me && r.technicianId === me.id && r.status === "draft");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [deleteTarget, setDeleteTarget] = useState<TechnicianReport | null>(null);

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of reports ?? []) {
      if (r.status) set.add(r.status);
    }
    return [...set].sort();
  }, [reports]);

  const filtered = useMemo(() => {
    if (!reports) return [];
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== ALL && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.reportNumber.toLowerCase().includes(q) ||
        r.technicianName.toLowerCase().includes(q) ||
        r.workDescription.toLowerCase().includes(q)
      );
    });
  }, [reports, search, statusFilter]);

  const submittedCount = useMemo(
    () => (reports ?? []).filter((r) => r.status === "submitted" || r.status === "approved").length,
    [reports],
  );
  const draftCount = useMemo(
    () => (reports ?? []).filter((r) => r.status === "draft").length,
    [reports],
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteReport.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.reportNumber}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete technician report");
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title={canEdit ? "Reports" : "My Reports"}
        description={
          canEdit
            ? "Field work reports across all technicians. Parts cost and total cost are server-derived from attached Job Parts and labor hours -- see each report's detail page."
            : "Your own field work reports. Create one after you check out of a job; reports are read-only once created."
        }
        actions={
          <Button onClick={() => navigate("/reports/new")} className="gap-2">
            <Plus className="w-4 h-4" />
            New Report
          </Button>
        }
      />

      {!isLoading && !isError && (
        <div className="cirrus-summary" aria-label="Reports summary">
          <div>
            <span>Total reports</span>
            <strong>{(reports ?? []).length.toLocaleString()}</strong>
          </div>
          <div>
            <span>Submitted</span>
            <strong className="cirrus-summary-accent">{submittedCount.toLocaleString()}</strong>
          </div>
          <div>
            <span>Draft</span>
            <strong>{draftCount.toLocaleString()}</strong>
          </div>
        </div>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search reports"
            placeholder="Search by report number, employee, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {statusOptions.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && !isError && (
            <div className="cirrus-list-heading">
              <div>
                <h2>{canEdit ? "All Reports" : "Your Reports"}</h2>
                <p>Click a report code to view details or continue editing.</p>
              </div>
              <span aria-live="polite">
                {filtered.length.toLocaleString()} {filtered.length === 1 ? "report" : "reports"}
              </span>
            </div>
          )}
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load reports</ErrorStateTitle>
                <ErrorStateDescription>{error instanceof ApiError ? error.message : "Check that ems-backend is running."}</ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : filtered.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HardHat />
                </EmptyMedia>
                <EmptyTitle>No reports found</EmptyTitle>
                <EmptyDescription>{search || statusFilter !== ALL ? "Try a different search or filter." : "Create your first report to get started."}</EmptyDescription>
              </EmptyHeader>
              {!search && statusFilter === ALL && (
                <EmptyContent>
                  <Button size="sm" onClick={() => navigate("/reports/new")}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Report
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Report #</TableHead>
                  <TableHead>Employee</TableHead>
                  {/* [Office reports as Daily Task Reports] Project/Work
                      Order/Hours/Total Cost columns are gone from this list
                      entirely, not shown as "—" for office rows -- a single
                      shared table can't vary its own columns per row, and a
                      field-only breakdown next to a Daily Task Report row
                      would be exactly the "papered-over blanks" look the
                      redesign is fixing. A minimal common set (this) applies
                      cleanly to both kinds; the full breakdown lives on each
                      report's own detail page (chosen over splitting this
                      into two separate tables, the more disruptive option). */}
                  <TableHead>Description</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  {(canEdit || filtered.some((r) => canEditRow(r))) && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {/* [Technician Report automatic fields] reportNumber is
                          this report's own id -- shown shortened (with the
                          full UUID as a hover title) since a full UUID is
                          too long for a comfortable table cell. */}
                      <Link to={`/reports/${r.id}`} className="text-[#0f766e] hover:text-[#0d5f59] hover:underline flex items-center gap-1 font-mono text-xs font-semibold" title={r.id}>
                        {r.id.slice(0, 8).toUpperCase()}
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium text-[#0b1e36]">{r.technicianName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate" title={r.workDescription}>
                      {r.workDescription}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs tabular-nums">{formatDateTime(r.date)}</TableCell>
                    <TableCell>
                      <StatusBadge value={r.status} />
                    </TableCell>
                    {(canEditRow(r) || canDeleteAny) && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEditRow(r) && (
                              <DropdownMenuItem onClick={() => navigate(`/reports/${r.id}`)}>
                                <Pencil className="w-4 h-4" />
                                Edit
                              </DropdownMenuItem>
                            )}
                            {canDeleteAny && (
                              <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(r)}>
                                <Trash2 className="w-4 h-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.reportNumber}"?`}
        description="Any attached job parts are deleted with it (cascade)."
        confirmLabel="Delete"
        destructive
        loading={deleteReport.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
