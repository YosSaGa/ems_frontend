import { Briefcase } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { useMyTeamMember } from "@/api/team-members.ts";
import { PersonalSummary } from "./_components/PersonalSummary.tsx";
import { ManagerOverview } from "./_components/ManagerOverview.tsx";
import { AdminOverview } from "./_components/AdminOverview.tsx";
import { AccountantOverview } from "./_components/AccountantOverview.tsx";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// [Dashboard -- visual language rewrite, v32; width fix, v36] Information
// architecture: Current State -> Needs Attention -> Today -> Work Standing
// -> This Month -> Hours Trend + Recent Activity -> Payroll (see
// PersonalSummary.tsx for the composition -- typography-led, cards used
// only where content is genuinely list/chart-shaped). Role branching reads
// directly from the authenticated session's `roles` (GET /auth/me) --
// Owner/Admin get AdminOverview, Manager gets ManagerOverview, Accountant
// gets its own minimal branch (rather than falling through to the
// Technician/Staff view, since an Accountant login typically has no
// hr.team_members row), everyone else gets PersonalSummary. Viewer has no
// distinct branch: a read-only role with no operational identity of its
// own, so it resolves the same way an unassigned login always has.
//
// [v36] The wrapper was `max-w-5xl` (1024px) -- the same cap this app uses
// for single-record DETAIL pages, even though the Dashboard is meant to be
// the widest, most information-dense page in the app. On a large desktop
// (sidebar is a fixed 240px, AppLayout.tsx, `<main>` itself has no
// max-width of its own) that left several hundred pixels of unused margin
// on each side. Widened to `max-w-[1600px]` -- deliberately Dashboard-
// specific (the app's list/detail pages keep their own 5xl/6xl/7xl caps
// unchanged; AppLayout's shell was not touched) and deliberately not
// unbounded -- it still caps out on very large/ultrawide monitors rather
// than going edge-to-edge, per "do NOT blindly make it 100%." Horizontal
// padding now scales at `lg`/`xl` too, so the extra width doesn't just
// yank the existing narrow composition apart -- see PersonalSummary.tsx
// for how the internal composition was redesigned to actually use it
// (Current State | Needs Attention side by side on desktop, wider Work
// Standing columns, more breathing room in Today's metric group).
export default function DashboardPage() {
  const { user, roles, isLoading: isLoadingUser } = useCurrentUser();
  const { me, isLoading: isLoadingMe } = useMyTeamMember();

  const isAdminTier = roles.includes("Owner") || roles.includes("Admin");
  const isManagerTier = !isAdminTier && roles.includes("Manager");
  const isAccountantTier = !isAdminTier && !isManagerTier && roles.includes("Accountant");
  const isTechnicianTier = !isAdminTier && !isManagerTier && !isAccountantTier;

  const name = user?.name?.split(" ")[0] ?? user?.email ?? "";
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const roleBadge = roles.includes("Owner")
    ? "Owner"
    : roles.includes("Admin")
      ? "Admin"
      : roles.includes("Manager")
        ? "Manager"
        : roles.includes("Accountant")
          ? "Accountant"
          : me?.role;

  if (isLoadingUser || (isTechnicianTier && isLoadingMe)) {
    return (
      <div className="px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-4 sm:py-6 md:py-8 max-w-[1600px] mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-4 sm:py-6 md:py-8 max-w-[1600px] mx-auto space-y-6">
      <PageHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        description={dateLabel}
        actions={
          roleBadge ? (
            <span className="rounded-full border border-[#e2e8f0] bg-[#f1f5f9] px-3 py-1 text-xs font-semibold text-[#0b1e36]">
              {roleBadge}
            </span>
          ) : undefined
        }
      />

      {isAdminTier ? (
        <AdminOverview />
      ) : isManagerTier ? (
        <ManagerOverview />
      ) : isAccountantTier ? (
        <AccountantOverview />
      ) : me ? (
        <PersonalSummary me={me} />
      ) : (
        // Same "no employee profile linked" state My Work already shows --
        // this summary is inherently built around hr.team_members
        // identity, so there's nothing personal to show without one.
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Briefcase />
            </EmptyMedia>
            <EmptyTitle>No employee profile linked to this user</EmptyTitle>
            <EmptyDescription>Link this login to a team member record to see your personal work dashboard here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
