import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout.tsx";
import DashboardPage from "@/pages/dashboard/DashboardPage.tsx";
import LobbyPage from "@/pages/lobby/LobbyPage.tsx";
import JobPartsPage from "@/pages/job-parts/JobPartsPage.tsx";
import ProjectsPage from "@/pages/projects/ProjectsPage.tsx";
import ProjectDetailPage from "@/pages/projects/ProjectDetailPage.tsx";
import ClientsPage from "@/pages/clients/ClientsPage.tsx";
import ScheduledJobsPage from "@/pages/scheduled-jobs/ScheduledJobsPage.tsx";
import ScheduledJobDetailPage from "@/pages/scheduled-jobs/ScheduledJobDetailPage.tsx";
import WorkOrdersPage from "@/pages/work-orders/WorkOrdersPage.tsx";
import WorkOrderDetailPage from "@/pages/work-orders/WorkOrderDetailPage.tsx";
import TechnicianReportsPage from "@/pages/technician-reports/TechnicianReportsPage.tsx";
import TechnicianReportDetailPage from "@/pages/technician-reports/TechnicianReportDetailPage.tsx";
import MyWorkPage from "@/pages/my-work/MyWorkPage.tsx";
import AssignmentsPage from "@/pages/team/AssignmentsPage.tsx";
import CompensationPage from "@/pages/hr/CompensationPage.tsx";
import PayrollPeriodsPage from "@/pages/hr/PayrollPeriodsPage.tsx";
import PayrollPeriodDetailPage from "@/pages/hr/PayrollPeriodDetailPage.tsx";
import PayrollComponentsPage from "@/pages/hr/PayrollComponentsPage.tsx";
import WorkingSchedulesPage from "@/pages/hr/WorkingSchedulesPage.tsx";
import AttendancePage from "@/pages/hr/AttendancePage.tsx";
import AttendanceOverviewPage from "@/pages/hr/AttendanceOverviewPage.tsx";
import LeaveRequestsPage from "@/pages/hr/LeaveRequestsPage.tsx";
import PayrollPolicyPage from "@/pages/hr/PayrollPolicyPage.tsx";
import NotFound from "@/pages/NotFound.tsx";
import LoginPage from "@/pages/auth/LoginPage.tsx";
import PeoplePage from "@/pages/people/PeoplePage.tsx";
import PersonDetailPage from "@/pages/people/PersonDetailPage.tsx";
import RolesPage from "@/pages/admin/RolesPage.tsx";
import RoleDetailPage from "@/pages/admin/RoleDetailPage.tsx";
import { RequireAuth } from "@/components/auth/RequireAuth.tsx";
import { ComingSoon } from "@/components/ui/coming-soon.tsx";
import { NAV_GROUPS } from "@/components/layout/nav-config.ts";
import ExchangeRatesPage from "@/pages/exchange-rates/ExchangeRatesPage.tsx";
import DepartmentsPage from "@/pages/admin/departments/DepartmentsPage";
import HrAccountsPage from "@/pages/hr-accounts/HrAccountsPage.tsx";
// [HR module creation flows, claude_prompt.txt] New pages, aliased since
// their default-export names collide with the existing Admin pages above
// -- those are untouched, these are the HR module's own copies.
import HrDepartmentsPage from "@/pages/hr-accounts/departments/DepartmentsPage.tsx";
import HrRolesPage from "@/pages/hr-accounts/roles/RolesPage.tsx";

// [/reports rework] Old /technician-reports links (bookmarks, anything
// external) still resolve -- redirects to the equivalent /reports path,
// preserving the current URL's query string unchanged (the one param
// actually doing real work today is ?projectId=..., MyWorkPage's "Write
// Report" deep link). react-router's plain <Navigate to="/x" /> does NOT
// carry the search string along on its own -- <Navigate> needs it passed
// explicitly via the `to` object's own `search` field, hence this thin
// wrapper rather than a bare Navigate inline in the route table below.
function RedirectPreservingSearch({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={{ pathname: to, search: location.search }} replace />;
}

// Same as above, but for /technician-reports/:id specifically -- the :id
// segment itself has to carry over into the new path, not just the query
// string.
function TechnicianReportsRedirectWithId() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  return <Navigate to={{ pathname: `/reports/${id}`, search: location.search }} replace />;
}

// [One people page] Old /hr/employees/:id bookmarks still resolve -- same
// pattern as TechnicianReportsRedirectWithId above. An employee's id and
// its login's id are the same core.users row (see people.ts), so no id
// translation is needed, just the path.
function EmployeesRedirectWithId() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  return <Navigate to={{ pathname: `/admin/users/${id}`, search: location.search }} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/lobby" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/lobby"
          element={
            <RequireAuth>
              <LobbyPage />
            </RequireAuth>
          }
        />

        <Route
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route path="dashboard" element={<DashboardPage />} />

          {/* The functional modules for this vertical slice. */}
          {/* Items / Stock Movements UI moved to the separate inventory
              frontend (inventory_sys/frontend). Only Job Parts stays here,
              since WO parts deduction is a work-order concern. */}
          <Route path="job-parts" element={<JobPartsPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="scheduled-jobs" element={<ScheduledJobsPage />} />
          <Route path="scheduled-jobs/:id" element={<ScheduledJobDetailPage />} />
          <Route path="work-orders" element={<WorkOrdersPage />} />
          <Route path="work-orders/:id" element={<WorkOrderDetailPage />} />
          {/* [/reports rework] Same page components as before -- only the
              path changed, from /technician-reports to /reports, so the
              nav/URL no longer reads as technician-only now that
              OfficeReportForm shares this same list/detail page. The old
              /technician-reports path is preserved below as a redirect
              (bookmarks/links elsewhere in the app may still point at it),
              not removed outright. */}
          <Route path="reports" element={<TechnicianReportsPage />} />
          <Route path="reports/new" element={<TechnicianReportDetailPage />} />
          <Route path="reports/:id" element={<TechnicianReportDetailPage />} />
          <Route path="technician-reports" element={<RedirectPreservingSearch to="/reports" />} />
          <Route path="technician-reports/new" element={<RedirectPreservingSearch to="/reports/new" />} />
          <Route path="technician-reports/:id" element={<TechnicianReportsRedirectWithId />} />
          {/* [One people page] Employees and Users merged into one list --
              old /hr/employees links (bookmarks, anything external) still
              resolve via a redirect, same pattern as /technician-reports
              above. */}
          <Route path="hr/employees" element={<RedirectPreservingSearch to="/admin/users" />} />
          <Route path="hr/employees/:id" element={<EmployeesRedirectWithId />} />
          <Route path="my-work" element={<MyWorkPage />} />
          <Route path="team/assignments" element={<AssignmentsPage />} />
          <Route path="hr/compensation" element={<CompensationPage />} />
          <Route path="hr/payroll-periods" element={<PayrollPeriodsPage />} />
          <Route path="hr/payroll-periods/:id" element={<PayrollPeriodDetailPage />} />
          <Route path="hr/payroll-components" element={<PayrollComponentsPage />} />
          <Route path="hr/working-schedules" element={<WorkingSchedulesPage />} />
          <Route path="hr/attendance" element={<AttendancePage />} />
          <Route path="hr/attendance-overview" element={<AttendanceOverviewPage />} />
          <Route path="hr/leave-requests" element={<LeaveRequestsPage />} />
          <Route path="hr/payroll-policy" element={<PayrollPolicyPage />} />
          <Route path="hr/accounts" element={<HrAccountsPage />} />
          <Route path="hr/departments" element={<HrDepartmentsPage />} />
          <Route path="hr/roles" element={<HrRolesPage />} />
          <Route path="admin/users" element={<PeoplePage />} />
          <Route path="admin/users/:id" element={<PersonDetailPage />} />
          <Route path="admin/roles" element={<RolesPage />} />
          <Route path="admin/roles/:id" element={<RoleDetailPage />} />
          <Route path="exchange-rates" element={<ExchangeRatesPage />} />
          <Route path="admin/roles" element={<RolesPage />} />
          <Route path="admin/roles/:id" element={<RoleDetailPage />} />
          <Route path="admin/departments" element={<DepartmentsPage />} />
          {/* Every other nav item: a ComingSoon page naming the exact
              backend gap, never a form with nowhere to send its data. */}
          {NAV_GROUPS.flatMap((g) => g.items)
            .filter((item) => !item.functional)
            .map((item) => (
              <Route
                key={item.path}
                path={item.path.slice(1)}
                element={<ComingSoon icon={item.icon} title={item.label} description={item.comingSoonDescription ?? "Not yet implemented in this vertical slice."} />}
              />
            ))}

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
