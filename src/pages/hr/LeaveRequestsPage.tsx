import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarOff, Clock4, CheckCircle2, XCircle, Ban, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { UserAvatar } from "@/components/shared/UserAvatar.tsx";
import { ReviewLeaveRequestDialog } from "./_components/ReviewLeaveRequestDialog.tsx";
import { useLeaveRequests, type LeaveRequest } from "@/api/leave.ts";
import { leaveDuration, leaveReason, leaveTypeLabel } from "./leaveDisplay.ts";

const ALL = "__all__";

export default function LeaveRequestsPage() {
  const [params, setParams] = useSearchParams();
  const statusParam = params.get("status");
  const statusFilter = ["pending", "approved", "rejected", "cancelled"].includes(
    statusParam ?? "",
  )
    ? statusParam!
    : ALL;
  const setStatusFilter = (value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === ALL) next.delete("status");
      else next.set("status", value);
      return next;
    });

  const [search, setSearch] = useState("");
  const { data: requests, isLoading, isError, refetch } = useLeaveRequests();
  const [reviewTarget, setReviewTarget] = useState<LeaveRequest | null>(null);

  const visibleRequests = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return (requests ?? [])
      .filter(
        (request) =>
          (statusFilter === ALL || request.status === statusFilter) &&
          (!q ||
            request.employeeName.toLocaleLowerCase().includes(q) ||
            request.type.toLocaleLowerCase().includes(q)),
      )
      .slice()
      .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  }, [requests, statusFilter, search]);

  const stats = useMemo(() => {
    const list = requests ?? [];
    return {
      total: list.length,
      pending: list.filter((r) => r.status === "pending").length,
      approved: list.filter((r) => r.status === "approved").length,
      rejected: list.filter((r) => r.status === "rejected").length,
      cancelled: list.filter((r) => r.status === "cancelled").length,
    };
  }, [requests]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Leave Requests"
        description="Review and approve/reject leave. Paid vs unpaid is decided here, not by the employee's own request."
      />

      <div
        role="group"
        aria-label="Filter leave status"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      >
        {[
          {
            value: ALL,
            label: "Total Requests",
            count: stats.total,
            icon: CalendarOff,
            tone: "bg-primary/10 text-primary",
          },
          {
            value: "pending",
            label: "Pending",
            count: stats.pending,
            icon: Clock4,
            tone: "bg-status-warning/10 text-status-warning",
          },
          {
            value: "approved",
            label: "Approved",
            count: stats.approved,
            icon: CheckCircle2,
            tone: "bg-status-success/10 text-status-success",
          },
          {
            value: "rejected",
            label: "Rejected",
            count: stats.rejected,
            icon: XCircle,
            tone: "bg-status-danger/10 text-status-danger",
          },
          {
            value: "cancelled",
            label: "Cancelled",
            count: stats.cancelled,
            icon: Ban,
            tone: "bg-muted text-muted-foreground",
          },
        ].map(({ value, label, count, icon: Icon, tone }) => (
          <button
            key={value}
            type="button"
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilter(value)}
            className={`flex min-w-0 items-start justify-between gap-3 rounded-xl border bg-card px-4 py-4 text-left shadow-[0_1px_3px_#0a192f0a] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              statusFilter === value
                ? "border-primary ring-1 ring-primary"
                : "border-border hover:border-primary/50"
            }`}
          >
            <span className="min-w-0 space-y-1">
              <span className="block text-xs font-medium text-muted-foreground">
                {label}
              </span>
              <span className="block text-2xl font-semibold leading-tight tabular-nums text-foreground">
                {isLoading || isError ? "—" : count}
              </span>
            </span>
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      <section
        aria-label="Search and filter leave requests"
        className="cirrus-filters flex flex-wrap items-center justify-between gap-3"
      >
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            id="leave-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employee or leave type..."
            aria-label="Search employee or leave type"
            className="pl-9 w-full"
          />
        </div>
        <div className="flex items-center gap-2">
          {(search.trim() || statusFilter !== ALL) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter(ALL);
              }}
            >
              Clear filters
            </Button>
          )}
          {!isLoading && !isError && (
            <span role="status" className="text-xs text-muted-foreground tabular-nums">
              Showing {visibleRequests.length} of {(requests ?? []).length} requests
            </span>
          )}
        </div>
      </section>

      <div className="rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)] overflow-hidden">
        <div className="cirrus-list-heading">
          <div>
            <h2>Leave Requests</h2>
            <p>Pending requests are prioritized at the top for review.</p>
          </div>
          <span aria-live="polite">
            {visibleRequests.length.toLocaleString()}{" "}
            {visibleRequests.length === 1 ? "request" : "requests"}
          </span>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="p-6 text-center text-sm space-y-2">
            <p className="font-medium">Could not load leave requests.</p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : visibleRequests.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarOff />
              </EmptyMedia>
              <EmptyTitle>
                {search || statusFilter !== ALL
                  ? "No matching leave requests"
                  : "No leave requests"}
              </EmptyTitle>
              <EmptyDescription>
                {search || statusFilter !== ALL
                  ? "Try another employee name or status."
                  : "Requests submitted from My Work will show up here."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="divide-y divide-border md:hidden">
              {visibleRequests.map((r) => {
                const reasonParts = leaveReason(r.reason, false);
                return (
                  <div key={r.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar name={r.employeeName} />
                        <span className="font-medium text-sm truncate text-[#0b1e36]">
                          {r.employeeName}
                        </span>
                      </div>
                      <StatusBadge value={r.status} className="shrink-0" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="font-medium text-foreground">
                          {leaveTypeLabel(r.type, false)}
                        </span>
                        {reasonParts.session && (
                          <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                            {reasonParts.session}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 font-semibold tabular-nums text-primary shrink-0">
                        {leaveDuration(r.days, false)}
                      </span>
                    </div>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <div className="font-mono font-medium text-[#0b1e36] tabular-nums">
                        {r.startDate === r.endDate
                          ? r.startDate
                          : `${r.startDate} — ${r.endDate}`}
                      </div>
                      <p className="break-words leading-relaxed">
                        {reasonParts.detail || (
                          <span className="italic text-muted-foreground/70">No reason provided</span>
                        )}
                      </p>
                    </div>
                    {(r.payrollTreatment || r.status === "pending") && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div>
                          {r.payrollTreatment && (
                            <StatusBadge value={r.payrollTreatment} />
                          )}
                        </div>
                        {r.status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setReviewTarget(r)}
                          >
                            Review
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block">
              <Table className="[&_td]:!py-3.5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Dates & Reason</TableHead>
                    <TableHead className="text-right">
                      Leave duration
                      <span className="mt-0.5 block text-[10px] font-normal normal-case tracking-normal text-muted-foreground">
                        1 day = 8 hours
                      </span>
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payroll Treatment</TableHead>
                    <TableHead className="w-24" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRequests.map((r) => {
                    const reasonParts = leaveReason(r.reason, false);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar name={r.employeeName} />
                            <span className="text-[#0b1e36]">{r.employeeName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-sm font-medium text-[#0b1e36]">
                              {leaveTypeLabel(r.type, false)}
                            </span>
                            {reasonParts.session && (
                              <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {reasonParts.session}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          <div className="font-medium text-sm text-[#0b1e36] whitespace-nowrap tabular-nums">
                            {r.startDate === r.endDate
                              ? r.startDate
                              : `${r.startDate} — ${r.endDate}`}
                          </div>
                          <p className="mt-1 max-w-xs whitespace-normal break-words text-xs leading-relaxed text-muted-foreground">
                            {reasonParts.detail || (
                              <span className="italic text-muted-foreground/70">No reason provided</span>
                            )}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-primary">
                            {leaveDuration(r.days, false)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge value={r.status} />
                        </TableCell>
                        <TableCell>
                          {r.payrollTreatment ? (
                            <StatusBadge value={r.payrollTreatment} />
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          {r.status === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReviewTarget(r)}
                            >
                              Review
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      {reviewTarget && (
        <ReviewLeaveRequestDialog
          open={!!reviewTarget}
          onOpenChange={(open) => !open && setReviewTarget(null)}
          request={reviewTarget}
        />
      )}
    </div>
  );
}
