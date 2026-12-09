import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { RoleFormDialog } from "./_components/RoleFormDialog.tsx";
import { useRoles } from "@/api/roles.ts";
import { ApiError } from "@/api/client.ts";

// [Phase 2 -- role/permission management UI] Lists every core.roles row
// with a live userCount (see ems-backend RoleService.findAllWithUserCounts)
// so an admin can see at a glance which roles are actually in use before
// trying to edit or delete one. System roles (Owner/Admin/Manager/Staff/
// Technician/Accountant/Viewer) only keep their name/description fixed --
// their permissions are editable like any custom role's, see
// RoleDetailPage. The badge here is identification only, not a read-only
// indicator.
export default function RolesPage() {
  const { data: roles, isLoading, isError, error, refetch } = useRoles();
  const navigate = useNavigate();
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Manage roles and what each can do. System roles can't be renamed or deleted, but their permissions are editable."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Role
          </Button>
        }
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <ErrorState className="border-0">
              <ErrorStateHeader>
                <ErrorStateMedia variant="icon" />
                <ErrorStateTitle>Couldn't load roles</ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError ? error.message : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Try again
              </Button>
            </ErrorState>
          ) : !roles || roles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck />
                </EmptyMedia>
                <EmptyTitle>No roles yet</EmptyTitle>
                <EmptyDescription>Create a custom role to get started.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setFormOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Role
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => navigate(`/admin/roles/${r.id}`)}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.description ?? "—"}</TableCell>
                    <TableCell>
                      {r.isSystemRole ? <Badge variant="secondary">System</Badge> : <Badge variant="outline">Custom</Badge>}
                    </TableCell>
                    <TableCell className="text-sm">{r.userCount}</TableCell>
                    <TableCell />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <RoleFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
