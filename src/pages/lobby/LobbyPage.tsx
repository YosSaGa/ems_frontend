import { useNavigate } from "react-router-dom";
import { Cloud, LogOut, UserCircle } from "lucide-react";
import { useCurrentUser } from "@/contexts/current-user.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { ModuleCard } from "./_components/ModuleCard.tsx";
import { MODULES } from "./modules.config.ts";

export default function LobbyPage() {
  const { user, roles, isLoading, hasPermission, logout } = useCurrentUser();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const visibleModules = MODULES.filter(
    (module) => !module.permissionKey || hasPermission(module.permissionKey),
  );

  const userLabel = user?.name ?? user?.email ?? user?.externalSubject;

  return (
    <div className="min-h-screen bg-background">
      <div className="flex h-14 items-center justify-between gap-4 border-b border-border/70 px-4 sm:px-6 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm">
            <Cloud className="h-4 w-4" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold tracking-tight text-foreground">Cirrus</div>
            <div className="truncate text-[11px] font-medium text-teal-700/70">Enterprise EMS</div>
          </div>
        </div>

        {isLoading ? (
          <Skeleton className="h-9 w-32" />
        ) : (
          user && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <UserCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 text-right">
                  <div className="truncate font-medium leading-tight">{userLabel}</div>
                  {roles.length > 0 && (
                    <div className="truncate text-[11px] text-muted-foreground leading-tight">{roles.join(", ")}</div>
                  )}
                </div>
              </div>
              <Button variant="ghost" size="sm" className="gap-2" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </Button>
            </div>
          )
        )}
      </div>

      <div className="px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-8 max-w-[1600px] mx-auto space-y-6">
        <PageHeader title="Select a module" />

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleModules.map((module) => (
              <ModuleCard
                key={module.name}
                icon={module.icon}
                name={module.name}
                description={module.description}
                path={module.path}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
