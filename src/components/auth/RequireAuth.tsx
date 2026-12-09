import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Cloud } from "lucide-react";
import { useCurrentUser } from "@/contexts/current-user.tsx";

// [User Authentication] "Protect authenticated pages" -- wraps the entire
// AppLayout route subtree in App.tsx. No token / an invalid or expired one
// (already cleared by the 401 handler in CurrentUserProvider) -> redirect
// to /login, remembering where the user was headed so login can send them
// back there afterward.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useCurrentUser();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Cloud className="w-8 h-8 text-accent animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
