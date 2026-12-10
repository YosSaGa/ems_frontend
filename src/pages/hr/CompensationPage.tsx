import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Wallet, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { CompensationFormDialog } from "./_components/CompensationFormDialog.tsx";
import { useTeamMembers } from "@/api/team-members.ts";
import { useCompensationHistory, useCurrentCompensation } from "@/api/compensation.ts";

export default function CompensationPage() {
  const { data: teamMembers } = useTeamMembers();
  const [searchParams] = useSearchParams();
  // Deep-linkable from the Employee Detail page (?employeeId=...) --
  // preselects but doesn't lock the picker, so switching employees still works.
  const [employeeId, setEmployeeId] = useState<string>(() => searchParams.get("employeeId") ?? "");
  const { data: history, isLoading } = useCompensationHistory(employeeId || undefined);
  const { data: current } = useCurrentCompensation(employeeId || undefined);
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Compensation"
        description="Append-only salary history -- a raise is a new row with a later effective date, never an edit to an old one."
        actions={
          employeeId && (
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Record Change
            </Button>
          )
        }
      />

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">Employee</span>
        <div className="w-full max-w-sm">
          <Select value={employeeId || undefined} onValueChange={setEmployeeId}>
            <SelectTrigger className="w-full" aria-label="Choose an employee">
              <SelectValue placeholder="Choose an employee" />
            </SelectTrigger>
            <SelectContent>
              {(teamMembers ?? []).map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name} — {m.role}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {employeeId && !isLoading && history && history.length > 0 && (
        <div className="cirrus-summary" aria-label="Compensation summary">
          <div>
            <span>Current Base Salary</span>
            <strong className="cirrus-summary-accent">
              {current ? Number(current.baseSalary).toLocaleString() : "—"}
            </strong>
          </div>
          <div>
            <span>Payment Frequency</span>
            <strong className="capitalize">{current?.paymentFrequency ?? "—"}</strong>
          </div>
          <div>
            <span>History Records</span>
            <strong>{history.length.toLocaleString()}</strong>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {employeeId && !isLoading && history && history.length > 0 && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Salary History</h2>
                <p>Effective-dated compensation records for this employee.</p>
              </div>
              <span aria-live="polite">
                {history.length.toLocaleString()} {history.length === 1 ? "record" : "records"}
              </span>
            </div>
          )}
          {!employeeId ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Wallet />
                </EmptyMedia>
                <EmptyTitle>Choose an employee</EmptyTitle>
                <EmptyDescription>Pick someone above to see their salary history.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : !history || history.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Wallet />
                </EmptyMedia>
                <EmptyTitle>No compensation on file</EmptyTitle>
                <EmptyDescription>Record their starting salary to make them eligible for payroll calculation.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Effective From</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Base Salary</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium tabular-nums">
                      {c.effectiveDate}
                      {current?.id === c.id && <StatusBadge value="active" className="ml-2" />}
                    </TableCell>
                    <TableCell className="text-sm">{c.compensationType}</TableCell>
                    <TableCell className="font-semibold text-[#0b1e36] tabular-nums">{Number(c.baseSalary).toLocaleString()}</TableCell>
                    <TableCell className="text-sm text-muted-foreground capitalize">{c.paymentFrequency}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{c.notes ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {employeeId && <CompensationFormDialog open={formOpen} onOpenChange={setFormOpen} employeeId={employeeId} />}
    </div>
  );
}
