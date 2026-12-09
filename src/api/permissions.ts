// Maps to /settings/modules and /settings/permissions -- core.modules and
// core.permissions. Both are read-only reference data here (module/action
// catalog); the writable side (which permissions a role holds) lives in
// api/roles.ts.
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client.ts";

export type SettingsModule = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sortOrder: number;
};

export type Permission = {
  id: string;
  moduleId: string;
  action: string;
  code: string;
  description: string | null;
  // [HR module creation flows] Now mapped on the backend entity (was
  // previously a real column the API silently never returned).
  domain: "field" | "office" | "shared";
};

const MODULES_KEY = ["settings-modules"] as const;
const PERMISSIONS_KEY = ["settings-permissions"] as const;

export function useSettingsModules() {
  return useQuery({
    queryKey: MODULES_KEY,
    queryFn: () => apiClient.get<SettingsModule[]>("/settings/modules"),
  });
}

export function usePermissions() {
  return useQuery({
    queryKey: PERMISSIONS_KEY,
    queryFn: () => apiClient.get<Permission[]>("/settings/permissions"),
  });
}
