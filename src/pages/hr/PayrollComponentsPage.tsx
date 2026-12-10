import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Layers, Plus, Search, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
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
  const [filterMode, setFilterMode] = useState<"all" | "active" | "statutory">("all");
  const [search, setSearch] = useState("");

  const { activeCount, statutoryCount } = useMemo(() => {
    let active = 0;
    let statutory = 0;
    for (const c of components ?? []) {
      if (c.isActive) active += 1;
      if (c.isStatutory) statutory += 1;
    }
    return { activeCount: active, statutoryCount: statutory };
  }, [components]);

  const filteredComponents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (components ?? []).filter((c) => {
      if (filterMode === "active" && !c.isActive) return false;
      if (filterMode === "statutory" && !c.isStatutory) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.componentType.toLowerCase().includes(q)
      );
    });
  }, [components, filterMode, search]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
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

      {!isLoading && components && (
        <StatStrip columns={3}>
          <StatCard
            label="Total Components"
            value={components.length}
            icon={Layers}
            tone="turquoise"
            pressed={filterMode === "all"}
            onClick={() => setFilterMode("all")}
          />
          <StatCard
            label="Active"
            value={activeCount}
            icon={CheckCircle2}
            tone="success"
            pressed={filterMode === "active"}
            onClick={() => setFilterMode("active")}
          />
          <StatCard
            label="Statutory"
            value={statutoryCount}
            icon={ShieldCheck}
            pressed={filterMode === "statutory"}
            onClick={() => setFilterMode("statutory")}
          />
        </StatStrip>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search payroll components"
            placeholder="Search code, name, or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {(search.trim() || filterMode !== "all") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setFilterMode("all");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && components && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Components Catalog</h2>
                <p>Toggle active components available for payroll line items.</p>
              </div>
              <span aria-live="polite">
                {filteredComponents.length.toLocaleString()}{" "}
                {filteredComponents.length === 1 ? "component" : "components"}
              </span>
            </div>
          )}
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
          ) : filteredComponents.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Layers />
                </EmptyMedia>
                <EmptyTitle>No components match</EmptyTitle>
                <EmptyDescription>Try a different search or filter.</EmptyDescription>
              </EmptyHeader>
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
                {filteredComponents.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs text-[#475569]">{c.code}</TableCell>
                    <TableCell className="font-medium text-[#0b1e36]">{c.name}</TableCell>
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
