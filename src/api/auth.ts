// Maps to /auth -- login + session resolution. Plain async functions (not
// React Query hooks) because CurrentUserProvider (contexts/current-user.tsx)
// calls these directly from inside its own effects/handlers, not from a
// component render.
import { apiClient, apiClientWithCookies } from "./client.ts";
import type { User } from "./users.ts";

export type SessionResult = {
  accessToken: string;
  user: User;
  roles: string[];
  permissions: string[];
};

export type MeResult = {
  user: User;
  roles: string[];
  permissions: string[];
};

// claude_prompt.txt (this round): login must use the cookie-carrying
// client now -- this is the call whose response sets the shared
// `ems_sso` cookie (see ems-backend's AuthController.login()).
export function login(username: string, password: string): Promise<SessionResult> {
  return apiClientWithCookies.post<SessionResult>("/auth/login", {
    username,
    password,
  });
}

// claude_prompt.txt ("Auth fix: direct link to another app still asks for
// login"), known gap 1: ems-backend's /auth/me now (re)plants the ems_sso
// cookie when the request's bearer token has no valid one yet -- but a
// Set-Cookie on a cross-origin response is silently dropped by the
// browser unless the request that triggered it opted in. This call was
// still on the plain `apiClient` (no credentials), which would have made
// that backend fix a no-op here. Switched to apiClientWithCookies for
// that reason -- everything else about this call is unchanged.
export function fetchMe(): Promise<MeResult> {
  return apiClientWithCookies.get<MeResult>("/auth/me");
}

// claude_prompt.txt ("SSO: opening a direct link to another app asks for
// login again"): called once on boot when there is no local token --
// resolves to a real session if the shared cookie is valid, or rejects
// (401) exactly like a failed fetchMe() if there is none, so the caller's
// existing catch-and-show-login-page path needs no new branch.
export function ssoHydrate(): Promise<SessionResult> {
  return apiClientWithCookies.get<SessionResult>("/auth/sso");
}

// claude_prompt.txt (this round): logout must also clear the shared
// cookie server-side, or a fresh visit (here or in any other app sharing
// this login) would silently sign back in via ssoHydrate() moments later.
// Best-effort -- the local session clears regardless of whether this call
// succeeds (see current-user.tsx's logout()).
export function ssoLogout(): Promise<unknown> {
  return apiClientWithCookies.post("/auth/logout");
}

export type QtHandoffResult = {
  handoffToken: string;
};

// claude_prompt.txt (v202 -- "Secure SSO Handoff & Session Lifecycle
// Implementation", reference investigation v201): replaces forwarding this
// tab's own long-lived EMS token through the QT handoff link -- v201 found
// that's why a QT session could expire sooner than a user expects (it
// inherited whatever was left on EMS's token, not a fresh 24h). This is a
// normal guarded call (the plain `apiClient`, Bearer-only, no cookie
// needed) -- identity for the resulting handoff credential comes from
// whichever account this tab's own Bearer token belongs to, exactly like
// every other authenticated EMS request; nothing here can ask for a
// handoff on anyone else's behalf.
export function requestQtHandoff(): Promise<QtHandoffResult> {
  return apiClient.post<QtHandoffResult>("/auth/qt-handoff");
}
