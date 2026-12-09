import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Pencil, Trash2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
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
          <>
            {role.isSystemRole ? (
              <Badge variant="secondary">System role</Badge>
            ) : (
              <>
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
          </>
        }
      />

      {isSystemRole && (
        <Card className="border-amber-500/30">
          <CardContent className="pt-6 flex items-start gap-3 text-sm text-amber-700 dark:text-amber-400">
            <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
            <p>
              "{role.name}" is a system role -- its name and description stay fixed, and it can't be renamed or deleted.
              Its permissions, below, are editable like any other role.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Permissions</CardTitle>
          <Button size="sm" onClick={handleSave} disabled={!dirty || replacePermissions.isPending}>
            {replacePermissions.isPending ? "Saving..." : "Save"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {sortedModules.map((module) => {
            const modulePermissions = sortActions((permissionsByModule.get(module.id) ?? []).map((p) => p.action)).map(
              (action) => (permissionsByModule.get(module.id) ?? []).find((p) => p.action === action)!,
            );
            if (modulePermissions.length === 0) return null;
            return (
              <div key={module.id} className="space-y-2">
                <div className="text-sm font-semibold">{module.name}</div>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  {modulePermissions.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox checked={checked.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                      {actionLabel(p.action)}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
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
