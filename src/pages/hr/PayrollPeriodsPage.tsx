import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  Plus,
  ArrowRight,
  Calculator,
  ShieldCheck,
  Banknote,
  AlertCircle,
  Search,
} from "lucide-react";
import { ApiError } from "@/api/client.ts";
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
  EmptyContent,
} from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { PayrollPeriodFormDialog } from "./_components/PayrollPeriodFormDialog.tsx";
import { usePayrollPeriods } from "@/api/payroll-periods.ts";

const PROGRESS_STATUSES = ["draft", "calculating", "calculated", "reviewed"];

export default function PayrollPeriodsPage() {
  const { data: periods, isLoading, isError, error, refetch } = usePayrollPeriods();
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const visiblePeriods = useMemo(
    () =>
      (periods ?? []).filter(
        (p) =>
          p.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
          (status === "all" ||
            (status === "inProgress"
              ? PROGRESS_STATUSES.includes(p.status)
              : p.status === status)),
      ),
    [periods, search, status],
  );

  const stats = useMemo(() => {
    const list = periods ?? [];
    return {
      total: list.length,
      inProgress: list.filter((p) => PROGRESS_STATUSES.includes(p.status)).length,
      approved: list.filter((p) => p.status === "approved").length,
      paid: list.filter((p) => p.status === "paid").length,
    };
  }, [periods]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Payroll Periods"
        description="Draft → Calculated → Reviewed → Approved → Paid. Once approved/paid, records are frozen -- corrections go through an adjustment record."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-1.5">
            <Plus className="size-3.5" />
            New Period
          </Button>
        }
      />

      <div className="space-y-2">
        <StatStrip>
          <StatCard
            label="Total Periods"
            value={isLoading || isError ? "—" : stats.total}
            icon={CalendarClock}
            tone="turquoise"
            pressed={status === "all"}
            onClick={() => setStatus("all")}
          />
          <StatCard
            label="In Progress"
            value={isLoading || isError ? "—" : stats.inProgress}
            icon={Calculator}
            tone="warning"
            pressed={status === "inProgress" || PROGRESS_STATUSES.includes(status)}
            onClick={() => setStatus("inProgress")}
          />
          <StatCard
            label="Approved"
            value={isLoading || isError ? "—" : stats.approved}
            icon={ShieldCheck}
            pressed={status === "approved"}
            onClick={() => setStatus("approved")}
          />
          <StatCard
            label="Paid"
            value={isLoading || isError ? "—" : stats.paid}
            icon={Banknote}
            tone="success"
            pressed={status === "paid"}
            onClick={() => setStatus("paid")}
          />
        </StatStrip>
        <p className="text-xs text-muted-foreground">
          Select a card to filter payroll periods by status.
        </p>
      </div>

      <div className="cirrus-filters flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:max-w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search payroll periods"
            placeholder="Search payroll periods..."
          />
        </div>
        {(status === "inProgress" || PROGRESS_STATUSES.includes(status)) && (
          <select
            className="h-9 rounded-md border border-border bg-card px-3 text-sm"
            aria-label="In-progress status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="inProgress">All in progress</option>
            <option value="draft">Draft</option>
            <option value="calculating">Calculating</option>
            <option value="calculated">Calculated</option>
            <option value="reviewed">Reviewed</option>
          </select>
        )}
        {(search.trim() || status !== "all") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatus("all");
            }}
          >
            Clear filters
          </Button>
        )}
        {!isLoading && !isError && (
          <span role="status" className="ml-auto text-xs text-muted-foreground tabular-nums">
            {visiblePeriods.length} / {(periods ?? []).length}
          </span>
        )}
      </div>

      <div className="rounded-xl border border-border/90 bg-card shadow-[0_1px_2px_rgba(10,25,47,0.04)] overflow-hidden">
        {!isLoading && !isError && periods && periods.length > 0 && (
          <div className="cirrus-list-heading">
            <div>
              <h2>Payroll Periods</h2>
              <p>Open a period to calculate, review, approve, or mark paid.</p>
            </div>
            <span aria-live="polite">
              {visiblePeriods.length.toLocaleString()}{" "}
              {visiblePeriods.length === 1 ? "period" : "periods"}
            </span>
          </div>
        )}
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center space-y-2">
            <AlertCircle
              className="size-6 mx-auto text-status-danger"
              aria-hidden="true"
            />
            <p className="text-[13px] font-medium">Could not load payroll periods</p>
            <p className="text-xs text-muted-foreground">
              {error instanceof ApiError
                ? error.message
                : "Check that ems-backend is running."}
            </p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : !periods || periods.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CalendarClock />
              </EmptyMedia>
              <EmptyTitle>No payroll periods yet</EmptyTitle>
              <EmptyDescription>
                Create one (e.g. "September 2026") to run payroll for that date
                range.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm" onClick={() => setFormOpen(true)}>
                <Plus className="size-3.5 mr-1.5" />
                New Period
              </Button>
            </EmptyContent>
          </Empty>
        ) : visiblePeriods.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            No payroll periods match these filters.
          </p>
        ) : (
          <>
            <ul className="divide-y sm:hidden">
              {visiblePeriods.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/hr/payroll-periods/${p.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 hover:bg-[#f8fafc]"
                  >
                    <span>
                      <span className="block font-medium text-[#0b1e36]">{p.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {p.periodStart} — {p.periodEnd}
                      </span>
                    </span>
                    <StatusBadge value={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Range</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-6" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiblePeriods.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">
                        <Link
                          to={`/hr/payroll-periods/${p.id}`}
                          className="group inline-flex items-center gap-1.5 text-[#0f766e] hover:text-[#0d5f59] font-semibold transition-colors"
                        >
                          {p.name}
                          <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-[#0f766e] group-hover:translate-x-0.5 transition-all" />
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {p.periodStart} — {p.periodEnd}
                      </TableCell>
                      <TableCell>
                        <StatusBadge value={p.status} />
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      <PayrollPeriodFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
