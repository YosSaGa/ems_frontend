import { useEffect, useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { ChevronDown, Cloud, Menu, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils.ts";
import { NAV_GROUPS, DASHBOARD_ITEM } from "@/components/layout/nav-config.ts";
import { CurrentUserSelector } from "@/components/layout/CurrentUserSelector.tsx";
import { Button } from "@/components/ui/button.tsx";
import Breadcrumbs from "@/components/layout/Breadcrumbs.tsx";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { requestQtHandoff } from "@/api/auth.ts";
import { ApiError } from "@/api/client.ts";

const QUOTATIONS_URL =
  (import.meta.env.VITE_QUOTATIONS_URL as string | undefined) ??
  `${window.location.protocol}//${window.location.hostname}:5000`;

const SIDEBAR_COLLAPSE_KEY = "ems.sidebar.collapsedGroups";

const MODULE_TINT: Record<string, string> = {
  "my-work": "bg-teal-500/10",
  hr: "bg-indigo-500/10",
  sales: "bg-lime-600/10",
  operations: "bg-yellow-600/10",
  inventory: "bg-stone-500/10",
  portal: "bg-blue-500/10",
  admin: "bg-slate-600/10",
};

function loadCollapsedGroups(): Set<string> {
  try {
    const raw = localStorage.getItem(SIDEBAR_COLLAPSE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] =
    useState<Set<string>>(loadCollapsedGroups);
  const [handoffPending, setHandoffPending] = useState(false);
  const location = useLocation();
  const { token, hasPermission } = useCurrentUser();

  // [One people page] The one deliberate exception to "this app has never
  // gated nav visibility by permission" (see nav-config.ts's own header
  // comment) -- the merged Users/People page is explicitly specified to
  // require team_members.read OR user_access.read to even appear in the
  // sidebar. Every other nav item is unaffected.
  const canSeeUsers = hasPermission("team_members.read") || hasPermission("user_access.read");
  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.path !== "/admin/users" || canSeeUsers),
  }));

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_COLLAPSE_KEY,
        JSON.stringify([...collapsedGroups]),
      );
    } catch {
      /* ignore */
    }
  }, [collapsedGroups]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleGroup = (id: string) =>
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const isActive = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const SidebarContent = ({ onNavigate }: { onNavigate?: () => void }) => (
    <div className="flex h-full flex-col bg-[#f3f7f8] text-[#1a2430]">
      {/* Brand */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
        <Link
          to={DASHBOARD_ITEM.path}
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-3"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm">
            <Cloud className="h-4 w-4" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold tracking-tight text-[#13202b]">
              Cirrus
            </div>
            <div className="truncate text-[11px] font-medium text-teal-700/70">
              Enterprise EMS
            </div>
          </div>
        </Link>

        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-[#5c6b79] transition hover:bg-white/80 md:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Dashboard */}
      <div className="px-3 pb-2">
        <Link
          to={DASHBOARD_ITEM.path}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition",
            isActive(DASHBOARD_ITEM.path)
              ? "bg-teal-600 text-white shadow-sm"
              : "text-[#3d4f5c] hover:bg-white/70",
          )}
        >
          <DASHBOARD_ITEM.icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{DASHBOARD_ITEM.label}</span>
        </Link>
      </div>

      <div className="mx-4 mb-1 h-px bg-[#dce5ea]" />

      {/* Modules */}
      <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-2">
        {visibleGroups.map((group) => {
          const collapsed = collapsedGroups.has(group.id);
          const hasActiveChild = group.items.some((item) =>
            isActive(item.path),
          );
          const tint = MODULE_TINT[group.id] ?? "bg-slate-400/10";

          return (
            <div
              key={group.id}
              className={cn(
                "overflow-hidden rounded-2xl border transition",
                collapsed
                  ? "border-transparent"
                  : "border-[#e2ebef] bg-white shadow-sm shadow-[#16212b]/[0.03]",
              )}
            >
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2.5 text-left transition",
                  collapsed ? "rounded-2xl hover:bg-white/80" : tint,
                )}
                aria-expanded={!collapsed}
              >
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-[11px] font-bold uppercase tracking-[0.08em]",
                    hasActiveChild ? "text-[#16212b]" : "text-[#5c6b79]",
                  )}
                >
                  {group.label}
                </span>
                {hasActiveChild && collapsed && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                )}
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-[#8b98a4] transition-transform duration-200",
                    collapsed && "-rotate-90",
                  )}
                />
              </button>

              {!collapsed && (
                <ul className="space-y-0.5 px-2 pb-2">
                  {group.items.map((item) => {
                    const active = isActive(item.path);
                    const className = cn(
                      "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition",
                      active
                        ? "bg-[#e8f6f4] font-medium text-teal-800"
                        : "text-[#3d4f5c] hover:bg-[#f4f8f9]",
                      !item.functional && "opacity-45",
                    );

                    const body = (
                      <>
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition",
                            active
                              ? "bg-teal-600 text-white shadow-sm"
                              : "bg-[#eef3f5] text-[#5c6b79]",
                          )}
                        >
                          <item.icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1 truncate leading-none">
                          {item.label}
                        </span>
                        {!item.functional && (
                          <span className="rounded-md bg-[#eef1f3] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#8b98a4]">
                            Soon
                          </span>
                        )}
                      </>
                    );

                    if (item.external) {
                      return (
                        <li key={item.path}>
                          <a
                            href={QUOTATIONS_URL}
                            aria-disabled={handoffPending}
                            onClick={async (e) => {
                              e.preventDefault();
                              if (handoffPending) return;

                              // No local session at all -- nothing to hand
                              // off, fall back to a plain (unauthenticated)
                              // navigation exactly as before.
                              if (!token) {
                                onNavigate?.();
                                window.location.href = QUOTATIONS_URL;
                                return;
                              }

                              // claude_prompt.txt (v202 -- "Secure SSO
                              // Handoff & Session Lifecycle
                              // Implementation"): request a fresh,
                              // purpose-specific handoff credential from
                              // the backend instead of reading/forwarding
                              // this tab's own EMS token -- never logged,
                              // and navigation only happens once the
                              // backend has actually issued one.
                              setHandoffPending(true);
                              try {
                                const { handoffToken } = await requestQtHandoff();
                                onNavigate?.();
                                window.location.href = `${QUOTATIONS_URL}#sso=${encodeURIComponent(handoffToken)}`;
                              } catch (err) {
                                toast.error(
                                  err instanceof ApiError
                                    ? err.message
                                    : "Could not open Quotations — please try again.",
                                );
                              } finally {
                                setHandoffPending(false);
                              }
                            }}
                            className={cn(className, handoffPending && "pointer-events-none opacity-60")}
                          >
                            {body}
                          </a>
                        </li>
                      );
                    }

                    return (
                      <li key={item.path}>
                        <Link
                          to={item.path}
                          onClick={onNavigate}
                          className={className}
                        >
                          {body}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[#e2ebef] bg-white/60 p-2 backdrop-blur">
        <CurrentUserSelector />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="hidden w-[260px] shrink-0 border-r border-[#e2ebef] md:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#13202b]/45"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(300px,90vw)] flex-col bg-[#f3f7f8] shadow-2xl">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-card/90 px-3 backdrop-blur md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Cloud className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight">
              Cirrus EMS
            </span>
          </div>
        </header>

        <Breadcrumbs />

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}