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

      <Panel className="border-[#e2e8f0] bg-white max-w-xl">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e] flex-shrink-0">
            <Info className="w-4 h-4" />
          </span>
          <div className="space-y-3">
            <p className="text-sm text-[#334155]">
              This Dashboard is currently built around field/operational roles (Staff, Technician, Manager, Admin, Owner). An Accountant-specific summary --
              pending payroll periods, recent payroll runs -- is a reasonable future addition, but wasn't in scope for this round.
            </p>
            <Link
              to="/hr/payroll-periods"
              className="inline-flex items-center rounded-lg bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d5f59] transition-colors"
            >
              Go to Payroll
            </Link>
          </div>
        </div>
      </Panel>
    </div>
  );
}
