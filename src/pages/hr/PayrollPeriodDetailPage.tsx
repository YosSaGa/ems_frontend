import { Fragment, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Calculator, CheckCircle2, ShieldCheck, Banknote, ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { LineItemForm } from "./_components/LineItemForm.tsx";
import { AdjustmentFormDialog } from "./_components/AdjustmentFormDialog.tsx";
import { CalculationSnapshotPanel } from "./_components/CalculationSnapshotPanel.tsx";
import {
  usePayrollPeriod,
  useCalculatePayrollPeriod,
  useReviewPayrollPeriod,
  useApprovePayrollPeriod,
  usePayPayrollPeriod,
  type CalculateResult,
} from "@/api/payroll-periods.ts";
import { usePayrollRecords, type PayrollRecord } from "@/api/payroll.ts";
import { ApiError } from "@/api/client.ts";
import { cn } from "@/lib/utils.ts";

const LIFECYCLE_STEPS = [
  { key: "draft", label: "Draft" },
  { key: "calculated", label: "Calculated" },
  { key: "reviewed", label: "Reviewed" },
  { key: "approved", label: "Approved" },
  { key: "paid", label: "Paid" },
] as const;

export default function PayrollPeriodDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: period, isLoading } = usePayrollPeriod(id);
  const { data: records } = usePayrollRecords(id ? { payrollPeriodId: id } : undefined);

  const calculate = useCalculatePayrollPeriod();
  const review = useReviewPayrollPeriod();
  const approve = useApprovePayrollPeriod();
  const pay = usePayPayrollPeriod();

  const [lastResult, setLastResult] = useState<CalculateResult | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adjustmentTarget, setAdjustmentTarget] = useState<PayrollRecord | null>(null);

  // [Actor-trust fix] No more requireUser()/currentUserId gate on these
  // three actions -- the backend now resolves the acting user from the
  // real authenticated session (JwtAuthGuard), not from a value this page
  // used to have to supply itself, so there's nothing left to validate
  // client-side before sending.
  const handleCalculate = async () => {
    if (!id) return;
    try {
      const result = await calculate.mutateAsync(id);
      setLastResult(result);
      toast.success(`Calculated payroll for ${result.processed} employee(s)${result.skipped.length ? `, ${result.skipped.length} skipped` : ""}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to calculate");
    }
  };

  const handleReview = async () => {
    if (!id) return;
    try {
      await review.mutateAsync(id);
      toast.success("Marked as reviewed");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to mark reviewed");
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    try {
      await approve.mutateAsync(id);
      toast.success("Approved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to approve");
    }
  };

  const handlePay = async () => {
    if (!id) return;
    try {
      await pay.mutateAsync(id);
      toast.success("Marked as paid");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to mark paid");
    }
  };

  const totals = useMemo(() => {
    let gross = 0;
    let deductions = 0;
    let net = 0;
    for (const r of records ?? []) {
      if (r.grossPay) gross += Number(r.grossPay);
      if (r.totalDeductions) deductions += Number(r.totalDeductions);
      if (r.netPay) net += Number(r.netPay);
    }
    return { gross, deductions, net };
  }, [records]);

  if (isLoading || !period) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }

  const frozen = period.status === "approved" || period.status === "paid";
  const currentStepIdx = Math.max(
    0,
    LIFECYCLE_STEPS.findIndex((s) => s.key === period.status),
  );

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <Link to="/hr/payroll-periods" className="text-sm font-medium text-[#475569] hover:text-[#0b1e36] transition-colors inline-flex items-center gap-1.5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Payroll Periods
      </Link>

      <PageHeader
        title={period.name}
        description={`${period.periodStart} — ${period.periodEnd}`}
        actions={<StatusBadge value={period.status} />}
      />

      {records && records.length > 0 && (
        <div className="cirrus-summary cirrus-summary-4" aria-label="Payroll period totals">
          <div>
            <span>Employees</span>
            <strong>{records.length.toLocaleString()}</strong>
          </div>
          <div>
            <span>Total Gross</span>
            <strong>{totals.gross.toLocaleString()}</strong>
          </div>
          <div>
            <span>Total Deductions</span>
            <strong>{totals.deductions.toLocaleString()}</strong>
          </div>
          <div>
            <span>Total Net Pay</span>
            <strong className="cirrus-summary-accent">{totals.net.toLocaleString()}</strong>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Lifecycle</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const done = idx < currentStepIdx;
              const active = idx === currentStepIdx;
              return (
                <div key={step.key} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border",
                      active
                        ? "border-[#0f766e] bg-[#0f766e] text-white"
                        : done
                          ? "border-[#0f766e]/30 bg-[#0f766e]/10 text-[#0f766e]"
                          : "border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]",
                    )}
                  >
                    <span className="tabular-nums">{idx + 1}.</span>
                    {step.label}
                  </span>
                  {idx < LIFECYCLE_STEPS.length - 1 && (
                    <span className="text-xs text-[#94a3b8] select-none" aria-hidden="true">→</span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleCalculate} disabled={frozen || calculate.isPending} className="gap-2">
              <Calculator className="w-4 h-4" />
              {calculate.isPending ? "Calculating..." : period.status === "draft" ? "Calculate" : "Recalculate"}
            </Button>
            <Button size="sm" variant="outline" onClick={handleReview} disabled={period.status !== "calculated" || review.isPending} className="gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Mark Reviewed
            </Button>
            <Button size="sm" variant="outline" onClick={handleApprove} disabled={period.status !== "reviewed" || approve.isPending} className="gap-2">
              <ShieldCheck className="w-4 h-4" />
              Approve
            </Button>
            <Button size="sm" onClick={handlePay} disabled={period.status !== "approved" || pay.isPending} className="gap-2">
              <Banknote className="w-4 h-4" />
              Mark Paid
            </Button>
          </div>
        </CardContent>
      </Card>

      {lastResult && lastResult.warnings.length > 0 && (
        <Card className="border-amber-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              Configuration warnings from the last calculation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {lastResult.warnings.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </CardContent>
        </Card>
      )}

      {lastResult && lastResult.skipped.length > 0 && (
        <Card className="border-amber-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              {lastResult.skipped.length} employee(s) skipped in the last calculation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {lastResult.skipped.map((s) => (
              <div key={s.employeeId}>
                <span className="font-medium">{s.employeeName}</span> — {s.reason}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="cirrus-list-heading">
            <div>
              <h2>Payroll Records</h2>
              <p>Expand an employee row to inspect calculation snapshots and line items.</p>
            </div>
            <span aria-live="polite">
              {(records?.length ?? 0).toLocaleString()} {(records?.length ?? 0) === 1 ? "employee" : "employees"}
            </span>
          </div>
          {!records || records.length === 0 ? (
            <p className="text-muted-foreground text-sm px-6 pb-6">No records yet -- click Calculate above.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Employee</TableHead>
                  <TableHead>Basic Pay</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Deductions</TableHead>
                  <TableHead>Net Pay</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r) => {
                  const isOpen = expandedId === r.id;
                  return (
                    <Fragment key={r.id}>
                      <TableRow
                        className={cn("cursor-pointer", isOpen && "bg-[#0f766e]/[0.04]")}
                        onClick={() => setExpandedId(isOpen ? null : r.id)}
                      >
                        <TableCell>
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-[#0f766e]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-muted-foreground" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium text-[#0b1e36]">{r.employeeName}</TableCell>
                        <TableCell className="tabular-nums">{Number(r.basicPay).toLocaleString()}</TableCell>
                        <TableCell className="tabular-nums">{r.grossPay ? Number(r.grossPay).toLocaleString() : "—"}</TableCell>
                        <TableCell className="tabular-nums">{r.totalDeductions ? Number(r.totalDeductions).toLocaleString() : "—"}</TableCell>
                        <TableCell className="font-semibold text-[#0b1e36] tabular-nums">{r.netPay ? Number(r.netPay).toLocaleString() : "—"}</TableCell>
                        <TableCell>
                          <StatusBadge value={r.status} />
                        </TableCell>
                        <TableCell>
                          {(r.status === "approved" || r.status === "paid") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAdjustmentTarget(r);
                              }}
                            >
                              Adjust
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                      {isOpen && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={8} className="bg-[#f8fafc] p-4 sm:p-5 border-t border-[#e2e8f0]">
                            <div className="rounded-xl border border-[#e2e8f0] border-l-4 border-l-[#0f766e] bg-white p-4 space-y-4">
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">Calculation Breakdown</div>
                                <CalculationSnapshotPanel payrollRecordId={r.id} />
                              </div>
                              <div>
                                <div className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">Line Items</div>
                                <LineItemForm record={r} />
                              </div>
                              {r.adjustsRecordId && (
                                <p className="text-xs text-muted-foreground mt-3">This is an adjustment to record {r.adjustsRecordId}.</p>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {adjustmentTarget && (
        <AdjustmentFormDialog open={!!adjustmentTarget} onOpenChange={(open) => !open && setAdjustmentTarget(null)} original={adjustmentTarget} />
      )}
    </div>
  );
}
