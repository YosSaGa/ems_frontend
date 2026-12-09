
import { useState } from "react";
import {
  Plus,
  Building2,
  Users,
  BriefcaseBusiness,
  Pencil,
  Trash2,
} from "lucide-react";

import { PageHeader } from "@/components/layout/PageHeader.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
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

import { ApiError } from "@/api/client.ts";
import {
  useDepartments,
  useDeleteDepartment,
  type Department,
} from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";

import { DepartmentFormDialog } from "./_components/DepartmentFormDialog.tsx";

export default function DepartmentsPage() {
  const {
    data: departments,
    isLoading,
    isError,
    error,
    refetch,
  } = useDepartments();
  const { data: companies } = useCompanies();

  const [formOpen, setFormOpen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] =
    useState<Department | null>(null);

  const handleCreate = () => {
    setSelectedDepartment(null);
    setFormOpen(true);
  };

  const deleteDepartment = useDeleteDepartment();
  const handleDelete = async (department: Department) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${department.name}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      await deleteDepartment.mutateAsync(department.id);
    } catch (error) {
      window.alert(
        error instanceof ApiError
          ? error.message
          : "Failed to delete department. Please try again.",
      );
    }
  };

  const handleEdit = (department: Department) => {
    setSelectedDepartment(department);
    setFormOpen(true);
  };

  const handleDialogChange = (open: boolean) => {
    setFormOpen(open);

    if (!open) {
      setSelectedDepartment(null);
    }
  };



  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Departments"
        description="Manage company departments and view their assigned users and employees."
        actions={
          <Button onClick={handleCreate} className="gap-2">
            <Plus className="w-4 h-4" />
            New Department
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
                <ErrorStateTitle>
                  Couldn't load departments
                </ErrorStateTitle>
                <ErrorStateDescription>
                  {error instanceof ApiError
                    ? error.message
                    : "Check that ems-backend is running."}
                </ErrorStateDescription>
              </ErrorStateHeader>

              <Button
                size="sm"
                variant="outline"
                onClick={() => refetch()}
              >
                Try again
              </Button>
            </ErrorState>
          ) : !departments || departments.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 />
                </EmptyMedia>
                <EmptyTitle>No departments yet</EmptyTitle>
                <EmptyDescription>
                  Create a department to organize your users and employees.
                </EmptyDescription>
              </EmptyHeader>

              <EmptyContent>
                <Button size="sm" onClick={handleCreate}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Department
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Employees</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {departments.map((department) => (
                  <TableRow key={department.id}>
                    <TableCell className="font-mono text-sm">
                      {department.code}
                    </TableCell>

                    <TableCell className="font-medium">
                      {department.name}
                    </TableCell>

                    <TableCell className="text-sm text-muted-foreground">
                      {companies?.find((c) => c.id === department.companyId)?.name ?? "—"}
                    </TableCell>

                    <TableCell className="text-sm text-muted-foreground">
                      {department.description ?? "—"}
                    </TableCell>

                    <TableCell>
                      <span className="inline-flex items-center gap-2 text-sm">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        {department.userCount}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="inline-flex items-center gap-2 text-sm">
                        <BriefcaseBusiness className="w-4 h-4 text-muted-foreground" />
                        {department.employeeCount}
                      </span>
                    </TableCell>

                    <TableCell>
                      {department.isActive ? (
                        <Badge variant="secondary">Active</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleEdit(department)}
                          aria-label={`Edit ${department.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>

                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(department)}
                          disabled={deleteDepartment.isPending}
                          aria-label={`Delete ${department.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <DepartmentFormDialog
        open={formOpen}
        onOpenChange={handleDialogChange}
        department={selectedDepartment}
      />
    </div>
  );
}
