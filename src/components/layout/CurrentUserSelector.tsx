import { useNavigate } from "react-router-dom";
import { LogOut, UserCircle } from "lucide-react";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";

// The real signed-in-user display + logout action -- replaces the old
// dev-only manual "Current User" dropdown (see contexts/current-user.tsx).
export function CurrentUserSelector({ collapsed }: { collapsed?: boolean }) {
  const { user, roles, isLoading, logout } = useCurrentUser();
  const navigate = useNavigate();

  if (isLoading) {
    return <Skeleton className={collapsed ? "h-9 w-9 mx-auto" : "h-9 w-full"} />;
  }

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const label = user.name ?? user.email ?? user.externalSubject;

  if (collapsed) {
    return (
      <button
        onClick={handleLogout}
        title={`${label} -- click to log out`}
        className="flex items-center justify-center w-9 h-9 mx-auto rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <UserCircle className="w-5 h-5" />
      </button>
    );
  }

  return (
    <div className="px-2 space-y-1.5">
      <div className="flex items-center gap-2 px-1.5 text-sm text-sidebar-foreground">
        <UserCircle className="w-4 h-4 flex-shrink-0 text-sidebar-foreground/60" />
        <div className="min-w-0">
          <div className="truncate font-medium leading-tight">{label}</div>
          {roles.length > 0 && <div className="truncate text-[10px] text-sidebar-foreground/40 leading-tight">{roles.join(", ")}</div>}
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start gap-2 text-xs h-7 text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        onClick={handleLogout}
      >
        <LogOut className="w-3.5 h-3.5" />
        Log out
      </Button>
    </div>
  );
}
