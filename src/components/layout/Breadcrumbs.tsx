import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";
import { ALL_NAV_ITEMS } from "@/components/layout/nav-config.ts";

// Simpler than app/'s version (no locale prefix -- this app has no i18n).
export default function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split("/").filter(Boolean);

  if (segments.length === 0 || location.pathname === "/dashboard") {
    return null;
  }

  const crumbs = segments.map((_seg, idx) => {
    const to = `/${segments.slice(0, idx + 1).join("/")}`;
    const navItem = ALL_NAV_ITEMS.find((item) => item.path === to);
    const label = navItem?.label ?? _seg.charAt(0).toUpperCase() + _seg.slice(1).replace(/-/g, " ");
    const isLast = idx === segments.length - 1;
    return { to, label, isLast };
  });

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1 px-4 md:px-6 py-2 text-xs text-muted-foreground border-b border-border/50 bg-background/80 backdrop-blur-sm flex-shrink-0"
    >
      <Link to="/dashboard" className="flex items-center gap-1 hover:text-foreground transition-colors">
        <Home className="w-3 h-3" />
      </Link>
      {crumbs.map((crumb) => (
        <span key={crumb.to} className="flex items-center gap-1">
          <ChevronRight className="w-3 h-3 flex-shrink-0 text-muted-foreground/50" />
          {crumb.isLast ? (
            <span className="font-medium text-foreground">{crumb.label}</span>
          ) : (
            <Link to={crumb.to} className="hover:text-foreground transition-colors">
              {crumb.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
