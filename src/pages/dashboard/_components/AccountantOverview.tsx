import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import { Panel } from "@/components/shared/dashboard-primitives.tsx";

// [Dashboard -- role-aware, v32] Accountant previously fell through to the
// Technician/Staff branch, which is built around an `hr.team_members`
// profile an Accountant login often doesn't have -- they'd just see the
// "no employee profile linked" empty state. Handled explicitly instead, per
// this round's brief -- but deliberately NOT a full Accounting Dashboard
// (out of scope for this task): a minimal, honest pointer to where their
// real work already lives (Payroll), not a fabricated set of finance KPIs.
export function AccountantOverview() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-2xl sm:text-3xl font-semibold tracking-tight">Payroll & finance</p>
        <p className="text-sm text-muted-foreground mt-1.5">A dedicated Accountant overview isn't built yet -- your work lives in Payroll for now.</p>
      </div>

      <Panel className="bg-sand/40 border-sand max-w-xl">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-sand-foreground flex-shrink-0 mt-0.5" />
          <p className="text-sm text-sand-foreground">
            This Dashboard is currently built around field/operational roles (Staff, Technician, Manager, Admin, Owner). An Accountant-specific summary --
            pending payroll periods, recent payroll runs -- is a reasonable future addition, but wasn't in scope for this round.{" "}
            <Link to="/hr/payroll-periods" className="underline underline-offset-2 hover:text-primary">
              Go to Payroll
            </Link>
            .
          </p>
        </div>
      </Panel>
    </div>
  );
}
