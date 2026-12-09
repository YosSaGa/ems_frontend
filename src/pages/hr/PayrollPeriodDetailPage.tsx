import { Fragment, useState } from "react";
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

  if (isLoading || !period) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }

  const frozen = period.status === "approved" || period.status === "paid";

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <Link to="/hr/payroll-periods" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        Payroll Periods
      </Link>

      <PageHeader
        title={period.name}
        description={`${period.periodStart} — ${period.periodEnd}`}
        actions={<StatusBadge value={period.status} />}
      />

      <Card>
        <CardHeader>
          <CardTitle>Lifecycle</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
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
        <CardHeader>
          <CardTitle>Payroll Records</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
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
                {records.map((r) => (
                  <Fragment key={r.id}>
                    <TableRow className="cursor-pointer" onClick={() => setExpandedId(expandedId === r.id ? null : r.id)}>
                      <TableCell>{expandedId === r.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}</TableCell>
                      <TableCell className="font-medium">{r.employeeName}</TableCell>
                      <TableCell>{Number(r.basicPay).toLocaleString()}</TableCell>
                      <TableCell>{r.grossPay ? Number(r.grossPay).toLocaleString() : "—"}</TableCell>
                      <TableCell>{r.totalDeductions ? Number(r.totalDeductions).toLocaleString() : "—"}</TableCell>
                      <TableCell className="font-medium">{r.netPay ? Number(r.netPay).toLocaleString() : "—"}</TableCell>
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
                    {expandedId === r.id && (
                      <TableRow>
                        <TableCell />
                        <TableCell colSpan={7} className="bg-muted/30">
                          <div className="py-3 space-y-4">
                            <div>
                              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Calculation Breakdown</div>
                              <CalculationSnapshotPanel payrollRecordId={r.id} />
                            </div>
                            <div>
                              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Line Items</div>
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
                ))}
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
