import { useState } from "react";
import { ShieldAlert, Plus, AlertTriangle, Percent, Banknote, Clock4 } from "lucide-react";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { PayrollPolicyFormDialog } from "./_components/PayrollPolicyFormDialog.tsx";
import { usePayrollPolicyHistory, useCurrentPayrollPolicy } from "@/api/payroll-policy.ts";

export default function PayrollPolicyPage() {
  const { data: history, isLoading } = usePayrollPolicyHistory();
  const { data: current } = useCurrentPayrollPolicy();
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Payroll Policy"
        description="Company-wide Social Security and Overtime configuration -- append-only, resolved as-of each payroll period's end date."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Policy Version
          </Button>
        }
      />

      {!isLoading && current && (
        <StatStrip columns={3}>
          <StatCard
            label="SSO Employee Rate"
            value={
              current.socialSecurityEmployeeRate
                ? `${(Number(current.socialSecurityEmployeeRate) * 100).toFixed(2)}%`
                : "Not configured"
            }
            icon={Percent}
          />
          <StatCard
            label="SSO Salary Cap"
            value={
              current.socialSecuritySalaryCap
                ? Number(current.socialSecuritySalaryCap).toLocaleString()
                : "—"
            }
            icon={Banknote}
          />
          <StatCard
            label="OT Multiplier"
            value={
              current.overtimeRateMultiplier
                ? `${Number(current.overtimeRateMultiplier)}x`
                : "Not configured"
            }
            icon={Clock4}
            tone="turquoise"
          />
        </StatStrip>
      )}

      <Card className="border-amber-300/80 bg-amber-50/50">
        <CardContent className="pt-6 flex gap-3 text-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-medium text-[#0b1e36]">These are example configuration values, not confirmed legal rates.</span> The Social Security
            rate/cap and Overtime multiplier below must be confirmed against actual regulations and company policy before relying on them for a
            real payroll run. See <code className="text-xs">DATABASE_V3.md §32.5</code>.
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!isLoading && history && history.length > 0 && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Policy History</h2>
                <p>Append-only versions resolved as of each payroll period end date.</p>
              </div>
              <span aria-live="polite">
                {history.length.toLocaleString()} {history.length === 1 ? "version" : "versions"}
              </span>
            </div>
          )}
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : !history || history.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldAlert />
                </EmptyMedia>
                <EmptyTitle>No policy configured</EmptyTitle>
                <EmptyDescription>Social Security and Overtime pay will not be calculated for anyone until a policy is set.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setFormOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Policy Version
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Effective From</TableHead>
                  <TableHead>SSO Employee Rate</TableHead>
                  <TableHead>SSO Salary Cap</TableHead>
                  <TableHead>SSO Eligible</TableHead>
                  <TableHead>OT Multiplier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium tabular-nums text-[#0b1e36]">
                      {p.effectiveDate}
                      {current?.id === p.id && <StatusBadge value="active" className="ml-2" />}
                    </TableCell>
                    <TableCell className="tabular-nums">{p.socialSecurityEmployeeRate ? `${(Number(p.socialSecurityEmployeeRate) * 100).toFixed(2)}%` : "Not configured"}</TableCell>
                    <TableCell className="tabular-nums">{p.socialSecuritySalaryCap ? Number(p.socialSecuritySalaryCap).toLocaleString() : "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{p.socialSecurityEligibleEmploymentTypes.join(", ")}</TableCell>
                    <TableCell className="tabular-nums font-medium text-[#0b1e36]">{p.overtimeRateMultiplier ? `${Number(p.overtimeRateMultiplier)}x` : "Not configured"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PayrollPolicyFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
