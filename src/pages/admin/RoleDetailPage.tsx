import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  Pencil,
  Trash2,
  ShieldCheck,
  Layers,
  Users,
  Search,
  RotateCcw,
  Save,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { cn } from "@/lib/utils.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { RoleFormDialog } from "./_components/RoleFormDialog.tsx";
import { useRole, useRolePermissionIds, useReplaceRolePermissions, useDeleteRole } from "@/api/roles.ts";
import { useSettingsModules, usePermissions, type Permission } from "@/api/permissions.ts";
import { ApiError } from "@/api/client.ts";

const ACTION_ORDER = ["read", "create", "update", "delete", "approve", "export"];
function sortActions(actions: string[]): string[] {
  return [...actions].sort((a, b) => {
    const ai = ACTION_ORDER.indexOf(a);
    const bi = ACTION_ORDER.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

function actionLabel(action: string): string {
  return action.charAt(0).toUpperCase() + action.slice(1);
}

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: role, isLoading: roleLoading } = useRole(id);
  const { data: modules, isLoading: modulesLoading } = useSettingsModules();
  const { data: permissions, isLoading: permissionsLoading } = usePermissions();
  const { data: grantedIds, isLoading: grantedLoading } = useRolePermissionIds(id);
  const replacePermissions = useReplaceRolePermissions(id ?? "");
  const deleteRole = useDeleteRole();

  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [moduleSearch, setModuleSearch] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (grantedIds) setChecked(new Set(grantedIds));
  }, [grantedIds]);

  const permissionsByModule = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of permissions ?? []) {
      const list = map.get(p.moduleId) ?? [];
      list.push(p);
      map.set(p.moduleId, list);
    }
    return map;
  }, [permissions]);

  const sortedModules = useMemo(() => [...(modules ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [modules]);

  const visibleModules = useMemo(
    () => sortedModules.filter((m) => (permissionsByModule.get(m.id)?.length ?? 0) > 0),
    [sortedModules, permissionsByModule],
  );

  const totalPermissions = useMemo(
    () =>
      visibleModules.reduce(
        (sum, m) => sum + (permissionsByModule.get(m.id)?.length ?? 0),
        0,
      ),
    [visibleModules, permissionsByModule],
  );

  const activeModuleCount = useMemo(
    () =>
      visibleModules.filter((m) =>
        (permissionsByModule.get(m.id) ?? []).some((p) => checked.has(p.id)),
      ).length,
    [visibleModules, permissionsByModule, checked],
  );

  const filteredModules = useMemo(() => {
    const query = moduleSearch.trim().toLowerCase();
    if (!query) return visibleModules;
    return visibleModules.filter((m) => {
      if (m.name.toLowerCase().includes(query)) return true;
      const perms = permissionsByModule.get(m.id) ?? [];
      return perms.some((p) => p.action.toLowerCase().includes(query));
    });
  }, [visibleModules, permissionsByModule, moduleSearch]);

  const isLoading = roleLoading || modulesLoading || permissionsLoading || grantedLoading;
  const isSystemRole = role?.isSystemRole ?? false;

  const dirty = useMemo(() => {
    if (!grantedIds) return false;
    const original = new Set(grantedIds);
    if (original.size !== checked.size) return true;
    for (const id of checked) if (!original.has(id)) return true;
    return false;
  }, [checked, grantedIds]);

  const toggle = (permissionId: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(permissionId)) next.delete(permissionId);
      else next.add(permissionId);
      return next;
    });
  };

  const toggleModuleAll = (modulePermissions: Permission[]) => {
    const allChecked = modulePermissions.every((p) => checked.has(p.id));
    setChecked((prev) => {
      const next = new Set(prev);
      for (const p of modulePermissions) {
        if (allChecked) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  };

  const handleReset = () => {
    setChecked(new Set(grantedIds ?? []));
  };

  const handleSave = async () => {
    try {
      await replacePermissions.mutateAsync([...checked]);
      toast.success("Permissions saved");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save permissions");
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    try {
      await deleteRole.mutateAsync(id);
      toast.success("Role deleted");
      navigate("/admin/roles");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete role");
      setDeleteOpen(false);
    }
  };

  if (isLoading || !role) {
    return (
      <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <Link to="/admin/roles" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        Roles
      </Link>

      <PageHeader
        title={role.name}
        description={role.description ?? undefined}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {role.isSystemRole ? (
              <span className="rounded-full bg-[#0a192f] px-3 py-1 text-xs font-semibold text-white">
                System Role
              </span>
            ) : (
              <>
                <span className="rounded-full bg-[#0f766e]/10 px-3 py-1 text-xs font-semibold text-[#0f766e]">
                  Custom Role
                </span>
                <Button size="sm" variant="outline" onClick={() => setEditOpen(true)} className="gap-2">
                  <Pencil className="w-3.5 h-3.5" />
                  Rename
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDeleteOpen(true)} className="gap-2 text-destructive hover:text-destructive">
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </Button>
              </>
            )}
          </div>
        }
      />

      <StatStrip columns={3}>
        <StatCard
          label="Permissions Granted"
          value={`${checked.size} / ${totalPermissions}`}
          icon={ShieldCheck}
          tone="turquoise"
        />
        <StatCard
          label="Active Modules"
          value={`${activeModuleCount} / ${visibleModules.length}`}
          icon={Layers}
          tone="success"
        />
        <StatCard
          label="Assigned Users"
          value={role.userCount}
          icon={Users}
        />
      </StatStrip>

      {isSystemRole && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-50/60 px-4 py-3 flex items-start gap-3 text-sm text-amber-800">
          <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
          <p>
            "{role.name}" is a system role — its name and description stay fixed, and it can't be renamed or deleted.
            Its permissions below are editable like any other role.
          </p>
        </div>
      )}

      <Card>
        <div className="border-b border-border px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0b1e36]">Module Permissions</h2>
            <p className={cn("text-xs mt-0.5", dirty ? "text-amber-700 font-medium" : "text-muted-foreground")}>
              {dirty
                ? "Unsaved changes — click Save Changes to apply."
                : "Toggle individual actions or select an entire module."}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-52">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                className="h-8 pl-8 text-xs"
                aria-label="Filter modules"
                placeholder="Filter modules..."
                value={moduleSearch}
                onChange={(e) => setModuleSearch(e.target.value)}
              />
            </div>
            {dirty && (
              <Button size="sm" variant="ghost" onClick={handleReset} className="gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!dirty || replacePermissions.isPending}
              className="gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {replacePermissions.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
        <CardContent className="p-5 space-y-4">
          {filteredModules.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No modules match "{moduleSearch.trim()}".
            </p>
          ) : (
            filteredModules.map((module) => {
              const rawPermissions = permissionsByModule.get(module.id) ?? [];
              const modulePermissions = sortActions(rawPermissions.map((p) => p.action)).map(
                (action) => rawPermissions.find((p) => p.action === action)!,
              );
              const grantedInModule = modulePermissions.filter((p) => checked.has(p.id)).length;
              const allChecked = grantedInModule === modulePermissions.length;

              return (
                <div
                  key={module.id}
                  className="rounded-xl border border-border/80 bg-[#f8fafc]/60 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0b1e36]">
                        {module.name}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
                          grantedInModule > 0
                            ? "bg-[#0f766e]/10 text-[#0f766e]"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {grantedInModule}/{modulePermissions.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleModuleAll(modulePermissions)}
                      className="text-xs font-medium text-[#0f766e] hover:underline"
                    >
                      {allChecked ? "Clear" : "Select all"}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {modulePermissions.map((p) => {
                      const isChecked = checked.has(p.id);
                      return (
                        <label
                          key={p.id}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm cursor-pointer select-none transition-colors",
                            isChecked
                              ? "border-[#0f766e]/40 bg-[#0f766e]/8 text-[#0b1e36] font-medium"
                              : "border-border bg-white text-muted-foreground hover:border-[#0f766e]/30 hover:text-foreground",
                          )}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => toggle(p.id)}
                          />
                          {actionLabel(p.action)}
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <RoleFormDialog open={editOpen} onOpenChange={setEditOpen} role={role} />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{role.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {role.userCount > 0
                ? `This role is currently assigned to ${role.userCount} user(s). Reassign them to a different role before deleting it.`
                : "This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={role.userCount > 0 || deleteRole.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
