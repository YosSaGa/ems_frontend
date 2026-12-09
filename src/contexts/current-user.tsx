// The real session provider (User Authentication & Employee Onboarding
// slice) -- replaces the old dev-only manual "Current User" dropdown
// fallback. Holds the JWT (in localStorage, so a refresh doesn't log you
// out), the authenticated user's profile, and their resolved RBAC
// roles/permissions.
//
// Backward-compatible on purpose: `useCurrentUser()` still returns
// `currentUserId`/`currentUser` with the same shape ~20 existing call sites
// across this app already destructure (every write DTO's `createdBy`) --
// they now resolve to the REAL authenticated user's id instead of a
// manually-picked one, with zero changes needed at those call sites.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { login as apiLogin, fetchMe, ssoHydrate, ssoLogout } from "@/api/auth.ts";
import { setAuthToken, setUnauthorizedHandler, ApiError } from "@/api/client.ts";
import type { User } from "@/api/users.ts";

const TOKEN_KEY = "ems.authToken";

type CurrentUserContextValue = {
  // Real session surface.
  token: string | null;
  user: User | null;
  roles: string[];
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (code: string) => boolean;
  // Backward-compatible surface -- see file header.
  currentUserId: string | null;
  currentUser: User | undefined;
};

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(!!token);

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const clearSession = () => {
    setToken(null);
    setUser(null);
    setRoles([]);
    setPermissions([]);
    localStorage.removeItem(TOKEN_KEY);
  };

  // Registered once: any request anywhere that comes back 401 (expired
  // token, or the account was deactivated mid-session) clears the session
  // the same way an explicit logout would -- RequireAuth then redirects to
  // /login on its next render.
  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, []);

  // Hydrate the session from a stored token on load (or after a refresh)
  // by calling GET /auth/me -- never trust a locally-decoded token's claims
  // for anything but "one is present"; the server is the source of truth
  // for whether it's still valid and who it actually belongs to.
  //
  // claude_prompt.txt ("SSO: opening a direct link to another app asks for
  // login again"): when there is NO local token (a direct/bookmarked/
  // pasted visit, or a brand new tab), try the shared-cookie SSO bridge
  // once before giving up -- this is what makes a direct visit to this app
  // sign the user in automatically when they already have a valid session
  // in another app, with no login page shown. If the bridge has nothing
  // (no cookie, or an invalid/expired one), it rejects just like a failed
  // fetchMe() would, and the normal login page shows exactly as before.
  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setIsLoading(true);
      ssoHydrate()
        .then((res) => {
          if (cancelled) return;
          localStorage.setItem(TOKEN_KEY, res.accessToken);
          setToken(res.accessToken);
          setUser(res.user);
          setRoles(res.roles);
          setPermissions(res.permissions);
        })
        .catch(() => {
          // No session anywhere -- show the normal login page.
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
    setIsLoading(true);
    fetchMe()
      .then((res) => {
        if (cancelled) return;
        setUser(res.user);
        setRoles(res.roles);
        setPermissions(res.permissions);
      })
      .catch(() => {
        if (!cancelled) clearSession();
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = async (username: string, password: string) => {
    let result;
    try {
      result = await apiLogin(username, password);
    } catch (err) {
      throw err instanceof ApiError ? err : new Error("Login failed");
    }

    localStorage.setItem(TOKEN_KEY, result.accessToken);
    setToken(result.accessToken);
    setUser(result.user);
    setRoles(result.roles);
    setPermissions(result.permissions);
  };

  // claude_prompt.txt ("Fix: logging out of ems-frontend signs the user in
  // again"): the cookie-clearing request must finish BEFORE the local
  // session clears -- clearing the token synchronously re-runs the
  // hydrate effect above, whose ssoHydrate() was winning the race against
  // the still-in-flight logout and signing the user straight back in. The
  // server call's errors are swallowed (network error or any non-2xx) so a
  // failed logout call never leaves the user stuck signed in locally.
  const logout = async () => {
    try {
      await ssoLogout();
    } catch {
      // Best-effort -- the local session clears regardless.
    }
    clearSession();
  };

  const hasPermission = (code: string) => permissions.includes(code);

  return (
    <CurrentUserContext.Provider
      value={{
        token,
        user,
        roles,
        permissions,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        hasPermission,
        currentUserId: user?.id ?? null,
        currentUser: user ?? undefined,
      }}
    >
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser() {
  const ctx = useContext(CurrentUserContext);
  if (!ctx) throw new Error("useCurrentUser must be used within CurrentUserProvider");
  return ctx;
}

// Alias -- reads better at real auth call sites (login page, route guard,
// user menu) than "useCurrentUser", even though it's the same context.
export const useAuth = useCurrentUser;
