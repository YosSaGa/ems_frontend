import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Plus, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { PayrollPeriodFormDialog } from "./_components/PayrollPeriodFormDialog.tsx";
import { usePayrollPeriods } from "@/api/payroll-periods.ts";

export default function PayrollPeriodsPage() {
  const { data: periods, isLoading } = usePayrollPeriods();
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Payroll Periods"
        description="Draft → Calculated → Reviewed → Approved → Paid. Once approved/paid, records are frozen -- corrections go through an adjustment record."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Period
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : !periods || periods.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarClock />
                </EmptyMedia>
                <EmptyTitle>No payroll periods yet</EmptyTitle>
                <EmptyDescription>Create one (e.g. "September 2026") to run payroll for that date range.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setFormOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Period
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Range</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {periods.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">
                      <Link to={`/hr/payroll-periods/${p.id}`} className="hover:underline flex items-center gap-2">
                        {p.name}
                        <ArrowRight className="w-3 h-3 text-muted-foreground" />
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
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
          )}
        </CardContent>
      </Card>

      <PayrollPeriodFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
