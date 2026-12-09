// Centralized typed fetch client for ems-backend's REST API.
//
// Normalizes the ACTUAL NestJS error shape (ValidationPipe / rethrowDbError),
// not the hypothetical AppError(code, message) shape described in
// ARCHITECTURE_EMS.md -- that shape was never implemented in the real
// backend. A rejected request comes back as:
//   { "statusCode": 400, "message": "...", "error": "Bad Request" }
// (message can also be a string[] from class-validator -- joined below.)
// Exported so a caller that needs a raw, fully-qualified URL (e.g. an
// <img src> pointing at GET /storage/files/:key) can build one without
// duplicating this default/env-override logic -- see api/storage.ts.
// claude_prompt.txt (EMS hardening): VITE_API_BASE_URL wins when set. When
// it isn't, default to the HOSTNAME the page was itself loaded from (not a
// hardcoded "localhost") -- so a browser opened from another machine on the
// LAN (e.g. http://192.168.1.25:5174) calls that same host's backend
// instead of trying to reach "localhost" on the viewer's own machine. On
// the dev machine itself (localhost in the address bar) this is
// byte-identical to the old hardcoded default.
export const BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  `${window.location.protocol}//${window.location.hostname}:3000/api/v1/ems`;

export class ApiError extends Error {
  readonly statusCode: number;
  readonly error: string;

  constructor(statusCode: number, message: string, error: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.error = error;
  }
}

type NestErrorBody = {
  statusCode: number;
  message: string | string[];
  error?: string;
};

// [User Authentication] The current session's JWT, if any -- set by
// CurrentUserProvider (contexts/current-user.tsx) whenever it changes
// (login, logout, or hydrating from localStorage on load). Kept as a plain
// module-level variable rather than threaded through every call site: this
// client is a set of plain functions, not hooks, so it has no React context
// of its own to read from.
let authToken: string | null = null;
export function setAuthToken(token: string | null): void {
  authToken = token;
}

// Called whenever any request comes back 401 (missing/invalid/expired
// token, or the account was deactivated) -- CurrentUserProvider registers
// this once to clear its own state and let the route guard redirect to
// /login, instead of every single call site having to check for 401 itself.
let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

async function parseResponse<T>(res: Response): Promise<T> {
  // DELETE endpoints return 204 with no body.
  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") ?? "";
  const body: unknown = contentType.includes("application/json") ? await res.json() : await res.text();

  if (!res.ok) {
    if (res.status === 401) unauthorizedHandler?.();
    const errBody = body as NestErrorBody;
    const message = Array.isArray(errBody?.message) ? errBody.message.join("; ") : (errBody?.message ?? res.statusText);
    throw new ApiError(res.status, message, errBody?.error ?? res.statusText);
  }

  return body as T;
}

// [Photo viewing fix] Exported so a plain `fetch()` outside this module
// (AuthenticatedImage) can attach the same Bearer header this client
// already does for every JSON/multipart request -- a JWT-guarded
// GET /storage/files/* endpoint can never be reached by a plain <img src>
// (browsers don't attach custom headers to image requests), so anything
// that needs to display a stored file has to fetch it manually instead.
export function authHeaders(): Record<string, string> {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...init?.headers,
    },
  });
  return parseResponse<T>(res);
}

// A file upload posts a FormData body -- fetch sets its own
// multipart/form-data Content-Type (with the boundary), so this must NOT
// set a Content-Type header itself the way request() does for JSON.
async function requestMultipart<T>(path: string, formData: FormData): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, { method: "POST", body: formData, headers: authHeaders() });
  return parseResponse<T>(res);
}

export const apiClient = {
  get: <T>(path: string): Promise<T> => request<T>(path),
  post: <T>(path: string, data?: unknown): Promise<T> =>
    request<T>(path, { method: "POST", body: data !== undefined ? JSON.stringify(data) : undefined }),
  patch: <T>(path: string, data?: unknown): Promise<T> =>
    request<T>(path, { method: "PATCH", body: data !== undefined ? JSON.stringify(data) : undefined }),
  put: <T>(path: string, data?: unknown): Promise<T> =>
    request<T>(path, { method: "PUT", body: data !== undefined ? JSON.stringify(data) : undefined }),
  delete: <T>(path: string): Promise<T> => request<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, formData: FormData): Promise<T> => requestMultipart<T>(path, formData),
};

// claude_prompt.txt ("SSO: opening a direct link to another app asks for
// login again"): the three auth calls that need the browser to actually
// send/receive the shared `ems_sso` cookie (login, the SSO-hydrate check,
// logout) -- `credentials: "include"` is required for a cross-origin
// fetch to carry cookies at all; every other existing call is unaffected,
// on purpose (no reason for a stock-balance GET to carry it).
export const apiClientWithCookies = {
  post: <T>(path: string, data?: unknown): Promise<T> =>
    request<T>(path, { method: "POST", body: data !== undefined ? JSON.stringify(data) : undefined, credentials: "include" }),
  get: <T>(path: string): Promise<T> => request<T>(path, { credentials: "include" }),
};
