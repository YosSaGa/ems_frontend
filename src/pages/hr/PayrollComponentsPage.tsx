import { useState } from "react";
import { toast } from "sonner";
import { Layers, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { PayrollComponentFormDialog } from "./_components/PayrollComponentFormDialog.tsx";
import { usePayrollComponents, useUpdatePayrollComponent, type PayrollComponent } from "@/api/payroll-components.ts";
import { ApiError } from "@/api/client.ts";

function ActiveToggle({ component }: { component: PayrollComponent }) {
  const update = useUpdatePayrollComponent(component.id);
  const toggle = async () => {
    try {
      await update.mutateAsync({ isActive: !component.isActive });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to update");
    }
  };
  return <Checkbox checked={component.isActive} onCheckedChange={toggle} disabled={update.isPending} />;
}

export default function PayrollComponentsPage() {
  const { data: components, isLoading } = usePayrollComponents();
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Payroll Components"
        description="The configurable catalog of earnings/deductions payroll line items are built from -- overtime, allowances, statutory withholding, etc, without hard-coding them into the calculation engine."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Component
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-lg" />
              ))}
            </div>
          ) : !components || components.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Layers />
                </EmptyMedia>
                <EmptyTitle>No components yet</EmptyTitle>
                <EmptyDescription>
                  "Base Salary" is created automatically the first time a payroll period is calculated. Add others here (overtime, allowances,
                  statutory deductions).
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setFormOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Component
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Statutory</TableHead>
                  <TableHead>Active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {components.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.code}</TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>
                      <StatusBadge value={c.componentType} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{c.isStatutory ? "Yes" : "—"}</TableCell>
                    <TableCell>
                      <ActiveToggle component={c} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <PayrollComponentFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
