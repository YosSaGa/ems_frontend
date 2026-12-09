import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  ArrowRight,
  Calendar,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty.tsx";
import {
  ErrorState,
  ErrorStateHeader,
  ErrorStateMedia,
  ErrorStateTitle,
  ErrorStateDescription,
} from "@/components/ui/error-state.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { StatusBadge } from "@/components/shared/StatusBadge.tsx";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog.tsx";
import { ProjectFormDialog } from "./_components/ProjectFormDialog.tsx";
import { useProjects, useDeleteProject, type Project } from "@/api/projects.ts";
import { ApiError } from "@/api/client.ts";
import { cn } from "@/lib/utils.ts";

export default function ProjectsPage() {
  const { data: projects, isLoading, isError, error, refetch } = useProjects();
  const deleteProject = useDeleteProject();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const filtered = useMemo(() => {
    if (!projects) return [];
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.name.toLowerCase().includes(q));
  }, [projects, search]);

  const handleEdit = (p: Project) => {
    setEditTarget(p);
    setFormOpen(true);
  };

  const handleFormOpenChange = (open: boolean) => {
    setFormOpen(open);
    if (!open) setEditTarget(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProject.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Failed to delete project"
      );
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Projects"
        description="The root of the EMS workflow: Project → Work Order → Scheduled Job → Job Parts → Technician Report."
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-2 shadow-sm">
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            className="pl-9 h-10 bg-background"
            placeholder="Search projects by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {!isLoading && !isError && projects && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {filtered.length === projects.length
              ? `${projects.length} project${projects.length !== 1 ? "s" : ""}`
              : `${filtered.length} of ${projects.length}`}
          </p>
        )}
      </div>

      <Card className="overflow-hidden border shadow-sm">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-8">
              <ErrorState className="border-0">
                <ErrorStateHeader>
                  <ErrorStateMedia variant="icon" />
                  <ErrorStateTitle>Couldn't load projects</ErrorStateTitle>
                  <ErrorStateDescription>
                    {error instanceof ApiError
                      ? error.message
                      : "Check that ems-backend is running."}
                  </ErrorStateDescription>
                </ErrorStateHeader>
                <Button size="sm" variant="outline" onClick={() => refetch()}>
                  Try again
                </Button>
              </ErrorState>
            </div>
          ) : filtered.length === 0 ? (
            <Empty className="py-16">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderKanban className="w-6 h-6" />
                </EmptyMedia>
                <EmptyTitle>No projects found</EmptyTitle>
                <EmptyDescription>
                  {search
                    ? "Try a different search term."
                    : "Create your first project to get started."}
                </EmptyDescription>
              </EmptyHeader>
              {!search && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    New Project
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent bg-muted/40">
                    <TableHead className="pl-6 font-medium">Name</TableHead>
                    <TableHead className="font-medium">Status</TableHead>
                    <TableHead className="font-medium">Priority</TableHead>
                    <TableHead className="font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                        Schedule
                      </span>
                    </TableHead>
                    <TableHead className="font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Wallet className="w-3.5 h-3.5 text-muted-foreground" />
                        Budget
                      </span>
                    </TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => (
                    <TableRow
                      key={p.id}
                      className="group hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="pl-6 py-3.5">
                        <Link
                          to={`/projects/${p.id}`}
                          className="flex items-center gap-3 min-w-0 group/link"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0 ring-2 ring-offset-1 ring-offset-background"
                            style={{
                              backgroundColor: p.color,
                              // @ts-expect-error css var fallback
                              "--tw-ring-color": `${p.color}40`,
                            }}
                          />
                          <span className="font-medium truncate group-hover/link:underline underline-offset-2">
                            {p.name}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 -translate-x-1 group-hover/link:opacity-100 group-hover/link:translate-x-0 transition-all flex-shrink-0" />
                        </Link>
                      </TableCell>

                      <TableCell>
                        <StatusBadge value={p.status} />
                      </TableCell>

                      <TableCell>
                        <StatusBadge value={p.priority} />
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                          <span>
                            <span className="text-foreground/70">Start</span>{" "}
                            {p.startDate ?? "—"}
                          </span>
                          <span>
                            <span className="text-foreground/70">Due</span>{" "}
                            {p.dueDate ?? "—"}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="tabular-nums text-sm">
                        {p.budget
                          ? `$${Number(p.budget).toLocaleString()}`
                          : (
                            <span className="text-muted-foreground">—</span>
                          )}
                      </TableCell>

                      <TableCell className="pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className={cn(
                                "h-8 w-8 text-muted-foreground",
                                "opacity-70 sm:opacity-0 sm:group-hover:opacity-100 data-[state=open]:opacity-100 transition-opacity"
                              )}
                            >
                              <MoreHorizontal className="w-4 h-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem onClick={() => handleEdit(p)}>
                              <Pencil className="w-4 h-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 className="w-4 h-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectFormDialog
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        project={editTarget}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="Its tasks are deleted with it (cascade); Work Orders / Scheduled Jobs referencing it just lose the reference."
        confirmLabel="Delete"
        destructive
        loading={deleteProject.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}