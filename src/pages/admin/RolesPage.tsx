import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Plus,
  Users,
  Lock,
  SlidersHorizontal,
  Search,
  ChevronRight,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ErrorState, ErrorStateHeader, ErrorStateMedia, ErrorStateTitle, ErrorStateDescription } from "@/components/ui/error-state.tsx";
import { StatCard, StatStrip } from "@/components/shared/StatCard.tsx";
import { RoleBadge } from "@/components/shared/RoleBadge.tsx";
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
type TypeFilter = "all" | "system" | "custom";

export default function RolesPage() {
  const { data: roles, isLoading, isError, error, refetch } = useRoles();
  const navigate = useNavigate();
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const stats = useMemo(() => {
    const list = roles ?? [];
    let systemCount = 0;
    let customCount = 0;
    let totalAssignedUsers = 0;
    for (const r of list) {
      if (r.isSystemRole) systemCount += 1;
      else customCount += 1;
      totalAssignedUsers += r.userCount;
    }
    return {
      totalCount: list.length,
      systemCount,
      customCount,
      totalAssignedUsers,
    };
  }, [roles]);

  const filteredRoles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (roles ?? []).filter((r) => {
      if (typeFilter === "system" && !r.isSystemRole) return false;
      if (typeFilter === "custom" && r.isSystemRole) return false;
      if (!query) return true;
      return (
        r.name.toLowerCase().includes(query) ||
        (r.description ?? "").toLowerCase().includes(query)
      );
    });
  }, [roles, search, typeFilter]);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Manage roles and what each can do. System roles can't be renamed or deleted, but their permissions are editable."
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="rounded-full bg-[#0a192f] px-3 py-1 text-xs font-semibold text-white">
              Admin · Access Control
            </span>
            <Button onClick={() => setFormOpen(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              New Role
            </Button>
          </div>
        }
      />

      {!isLoading && !isError && (
        <StatStrip columns={4}>
          <StatCard
            label="Total Roles"
            value={stats.totalCount}
            icon={ShieldCheck}
            tone="turquoise"
            pressed={typeFilter === "all"}
            onClick={() => setTypeFilter("all")}
          />
          <StatCard
            label="System Roles"
            value={stats.systemCount}
            icon={Lock}
            tone="default"
            pressed={typeFilter === "system"}
            onClick={() =>
              setTypeFilter((prev) => (prev === "system" ? "all" : "system"))
            }
          />
          <StatCard
            label="Custom Roles"
            value={stats.customCount}
            icon={SlidersHorizontal}
            tone="success"
            pressed={typeFilter === "custom"}
            onClick={() =>
              setTypeFilter((prev) => (prev === "custom" ? "all" : "custom"))
            }
          />
          <StatCard
            label="Role Assignments"
            value={stats.totalAssignedUsers}
            icon={Users}
          />
        </StatStrip>
      )}

      <div className="cirrus-filters flex flex-wrap items-center gap-3">
        <div className="relative max-w-sm flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search roles"
            placeholder="Search role name or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Select
          value={typeFilter}
          onValueChange={(value) => setTypeFilter(value as TypeFilter)}
        >
          <SelectTrigger className="w-40" aria-label="Filter by role type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="system">System roles</SelectItem>
            <SelectItem value="custom">Custom roles</SelectItem>
          </SelectContent>
        </Select>

        {(search.trim() || typeFilter !== "all") && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setTypeFilter("all");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {!isLoading && !isError && (
            <div className="cirrus-list-heading">
              <div>
                <h2>Roles</h2>
                <p>Select a role to view or edit its module permissions.</p>
              </div>
              <span aria-live="polite">
                {filteredRoles.length.toLocaleString()}{" "}
                {filteredRoles.length === 1 ? "role" : "roles"}
              </span>
            </div>
          )}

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
          ) : filteredRoles.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck />
                </EmptyMedia>
                <EmptyTitle>No roles match</EmptyTitle>
                <EmptyDescription>Try a different search or role type filter.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <ul className="divide-y divide-border md:hidden">
                {filteredRoles.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/roles/${r.id}`)}
                      className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <RoleBadge name={r.name} />
                          {r.isSystemRole ? (
                            <span className="inline-flex items-center rounded-full bg-[#0a192f]/10 px-2 py-0.5 text-[11px] font-medium text-[#0a192f]">
                              System
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#0f766e]/10 px-2 py-0.5 text-[11px] font-medium text-[#0f766e]">
                              Custom
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {r.description ?? "—"}
                        </p>
                        <div className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                          <Users className="w-3.5 h-3.5" />
                          <span>{r.userCount} {r.userCount === 1 ? "user" : "users"}</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="hidden md:block w-full overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Role</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Users</TableHead>
                      <TableHead className="w-10 text-right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRoles.map((r) => (
                      <TableRow
                        key={r.id}
                        className="cursor-pointer group"
                        onClick={() => navigate(`/admin/roles/${r.id}`)}
                      >
                        <TableCell className="font-medium whitespace-nowrap">
                          <RoleBadge name={r.name} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-md">
                          {r.description ?? "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {r.isSystemRole ? (
                            <span className="inline-flex items-center rounded-full bg-[#0a192f]/10 px-2.5 py-0.5 text-xs font-medium text-[#0a192f]">
                              System
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#0f766e]/10 px-2.5 py-0.5 text-xs font-medium text-[#0f766e]">
                              Custom
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-[#0b1e36] tabular-nums">
                            <Users className="w-3.5 h-3.5 text-muted-foreground" />
                            {r.userCount}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <ChevronRight className="w-4 h-4 inline-block text-muted-foreground group-hover:text-[#0f766e] transition-colors" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <RoleFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
