// Navigation organized by business domain (per frontend_plan.md / the task
// brief), not by backend controller count. `functional: true` marks the
// only three routes that actually have write endpoints today -- everything
// else renders <ComingSoon> explaining why (see App.tsx), never a fake form.
import {
  LayoutDashboard,
  ContactIcon,
  FilePen,
  Receipt,
  FolderKanban,
  ClipboardList,
  CalendarDays,
  Package,
  HardHat,
  Truck,
  ShoppingBag,
  BookOpen,
  ShoppingCart,
  UserCircle,
  MessageSquareDot,
  Users,
  ShieldCheck,
  Settings,
  Briefcase,
  UsersRound,
  Wallet,
  CalendarClock,
  Layers,
  CalendarOff,
  ShieldAlert,
  Clock4,
  ListChecks,
  Building2,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  functional: boolean;
  comingSoonDescription?: string;
  // [Phase 8 -- Quotations SSO handoff] true for an item that opens a
  // SEPARATE app (a different origin/dev port), not an internal route built
  // in this app -- AppLayout.tsx renders it as a plain navigation (full
  // page load, same tab, carrying the current access token in the URL
  // fragment) instead of a react-router <Link>, since <Link to> can't cross
  // origins. `path` is kept here only for the (currently always-false)
  // isActive() highlight check, not as a real route.
  external?: boolean;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

// [My Work navigation restructure] Grouped and ORDERED to match a
// technician's actual end-to-end workflow, not by backend controller --
// "the sidebar must follow the technician's actual work flow from start to
// finish, so technicians should not have to jump between unrelated
// modules":
//   1. My Work / Assigned Work    -> /my-work (Assigned Work is the single
//      primary card there; Job Check-in/Start Work, Work Progress, Job
//      Check-out, and Employee Attendance clock-in are all embedded
//      IN that one page, not separate routes -- see MyWorkPage.tsx's own
//      comments. There is deliberately no separate nav entry for any of
//      those four: they are steps within My Work, not modules of their own,
//      and giving them their own route would be exactly the "duplicate
//      module" this restructure was asked to avoid.)
//   5. Report                     -> /reports ([/reports rework] renamed
//      from /technician-reports -- OfficeReportForm shares this exact same
//      list/detail page and table, so "Technician Reports" read as
//      technician-only even though it never was; label changed to match,
//      confirmed with the user rather than assumed)
//   6. Job Parts / Parts Used     -> /job-parts (parts/materials used, ditto)
// "Team Assignments" (deciding WHO gets assigned work -- a manager action,
// not a technician's own workflow step) moved out to the Operations group,
// next to the Projects/Work Orders/Scheduled Jobs it assigns people onto.
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "my-work",
    label: "My Work",
    items: [
      { label: "My Work", path: "/my-work", icon: Briefcase, functional: true },
      { label: "Reports", path: "/reports", icon: HardHat, functional: true },
      { label: "Job Parts", path: "/job-parts", icon: Package, functional: true },
    ],
  },
  {
    id: "hr-payroll",
    label: "HR & Payroll",
    items: [
      { label: "Accounts", path: "/hr/accounts", icon: Users, functional: true },
      // [One people page] "Employees" removed -- merged into the
      // "Users" entry (Administration group), which now shows every
      // person who is an employee or can log in. /hr/employees still
      // resolves (App.tsx redirect) for old bookmarks.
      { label: "Compensation", path: "/hr/compensation", icon: Wallet, functional: true },
      { label: "Working Schedules", path: "/hr/working-schedules", icon: CalendarDays, functional: true },
      { label: "Attendance", path: "/hr/attendance", icon: Clock4, functional: true },
      // [Attendance-vs-schedule display + working-schedules scoping, Part 3]
      // Gated the same way as Attendance itself -- in-page (AttendanceOverviewPage.tsx's
      // own `hasPermission("attendance.update")` check), not here: `functional`
      // only marks build-completeness, this app has never gated nav
      // visibility by permission (confirmed repeatedly, every prior audit).
      { label: "Attendance Overview", path: "/hr/attendance-overview", icon: ListChecks, functional: true },
      { label: "Leave Requests", path: "/hr/leave-requests", icon: CalendarOff, functional: true },
      { label: "Payroll Periods", path: "/hr/payroll-periods", icon: CalendarClock, functional: true },
      { label: "Payroll Components", path: "/hr/payroll-components", icon: Layers, functional: true },
      { label: "Payroll Policy", path: "/hr/payroll-policy", icon: ShieldAlert, functional: true },
      // [HR module creation flows, claude_prompt.txt] New pages for this
      // round's Flow 1/Flow 2 -- "Everything lives in the HR module (its
      // own pages)." Distinct from the existing Administration group's
      // Departments/Roles & Permissions entries below (untouched): those
      // still own edit/deactivate/delete; these only create.
      { label: "Departments", path: "/hr/departments", icon: Building2, functional: true },
      { label: "Roles", path: "/hr/roles", icon: ShieldCheck, functional: true },
    ],
  },
  {
    id: "sales",
    label: "Sales & Customer",
    items: [
      // [Clients page] Now a normal internal route (list + create + edit),
      // minimal field set per the v150 survey -- see ClientsPage.tsx /
      // ClientFormDialog.tsx.
      { label: "Clients", path: "/clients", icon: ContactIcon, functional: true },
      // [Phase 8] Ordered by the user: this opens the separate
      // quotations/frontend app (port 5000 by default, VITE_QUOTATIONS_URL)
      // with a single-sign-on token handoff, instead of being built as a
      // route in this app -- see AppLayout.tsx's `item.external` branch.
      { label: "Quotations", path: "/quotations", icon: FilePen, functional: true, external: true },
      { label: "Invoices", path: "/invoices", icon: Receipt, functional: false, comingSoonDescription: "sales.invoices has full CRUD in ems-backend, including payments; not yet built on the frontend in this vertical slice." },
    ],
  },
  {
    id: "operations",
    label: "Operations",
    items: [
      { label: "Projects", path: "/projects", icon: FolderKanban, functional: true },
      { label: "Work Orders", path: "/work-orders", icon: ClipboardList, functional: true },
      { label: "Scheduled Jobs", path: "/scheduled-jobs", icon: CalendarDays, functional: true },
      { label: "Team Assignments", path: "/team/assignments", icon: UsersRound, functional: true },
    ],
  },
  {
    // Items / Stock Movements moved to the separate inventory frontend
    // (inventory_sys/frontend); only procurement placeholders remain here.
    id: "inventory",
    label: "Procurement",
    items: [
      { label: "Suppliers", path: "/suppliers", icon: Truck, functional: false, comingSoonDescription: "procurement.suppliers has full CRUD in ems-backend; not yet built on the frontend in this vertical slice." },
      { label: "RFQs", path: "/rfqs", icon: BookOpen, functional: false, comingSoonDescription: "procurement.quote_requests has full CRUD in ems-backend; not yet built on the frontend in this vertical slice." },
      { label: "Supplier Quotes", path: "/supplier-quotes", icon: ShoppingBag, functional: false, comingSoonDescription: "procurement.supplier_quotes has full CRUD in ems-backend; not yet built on the frontend in this vertical slice." },
      { label: "Purchase Orders", path: "/purchase-orders", icon: ShoppingCart, functional: false, comingSoonDescription: "procurement.purchase_orders has full CRUD plus a receiving action in ems-backend; not yet built on the frontend in this vertical slice." },
    ],
  },
  {
    id: "portal",
    label: "Portal",
    items: [
      { label: "Access Tokens", path: "/portal/access-tokens", icon: UserCircle, functional: false, comingSoonDescription: "portal.client_access_tokens has full CRUD in ems-backend; not yet built on the frontend in this vertical slice." },
      { label: "Feedback", path: "/portal/feedback", icon: MessageSquareDot, functional: false, comingSoonDescription: "portal.client_feedback is create+read in ems-backend (append-only); not yet built on the frontend in this vertical slice." },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      { label: "Users", path: "/admin/users", icon: Users, functional: true },
      { label: "Roles & Permissions", path: "/admin/roles", icon: ShieldCheck, functional: true },
      { label: "Departments", path: "/admin/departments", icon: Building2, functional: true },
      { label: "Settings", path: "/admin/settings", icon: Settings, functional: false, comingSoonDescription: "core.organization and related settings tables are GET-only in ems-backend today -- no write endpoint exists yet." },
    ],
  },
  {
    id: "exchange-rates",
    label: "Exchange Rates",
    items: [
      { label: "Exchange Rates", path: "/exchange-rates", icon: Wallet, functional: true },
    ]
  },
];

export const DASHBOARD_ITEM: NavItem = { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, functional: true };

export const ALL_NAV_ITEMS: NavItem[] = [DASHBOARD_ITEM, ...NAV_GROUPS.flatMap((g) => g.items)];
