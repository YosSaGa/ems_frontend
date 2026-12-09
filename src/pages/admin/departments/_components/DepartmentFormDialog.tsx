
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form.tsx";

import {
  useCreateDepartment,
  useUpdateDepartment,
  type Department,
} from "@/api/departments.ts";
import { useCompanies } from "@/api/companies.ts";
import { ApiError } from "@/api/client.ts";

// [Companies -> core migration, claude_prompt.txt] companyId is now
// required on the Department entity/CreateDepartmentDto -- this existing
// dialog (create and edit) needs the same field as the new HR
// CreateDepartmentDialog or it can no longer create a valid department at
// all. Not named in the task's own frontend-change list (which only
// mentions the new HR dialog) -- added anyway, since leaving this
// pre-existing surface unable to satisfy a now-required field isn't an
// option; see the report's "anything I could not map" section.
const schema = z.object({
  companyId: z.string().trim().min(1, "Company is required"),
  code: z.string().trim().min(1, "Department code is required"),
  name: z.string().trim().min(1, "Department name is required"),
  description: z.string().optional(),
  isActive: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  companyId: "",
  code: "",
  name: "",
  description: "",
  isActive: true,
};

type DepartmentFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department?: Department | null;
};

export function DepartmentFormDialog({
  open,
  onOpenChange,
  department,
}: DepartmentFormDialogProps) {
  const createDepartment = useCreateDepartment();
  const updateDepartment = useUpdateDepartment(department?.id ?? "");
  const { data: companies, isLoading: isLoadingCompanies } = useCompanies(true);

  const isEditing = !!department;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;

    if (department) {
      form.reset({
        companyId: department.companyId,
        code: department.code,
        name: department.name,
        description: department.description ?? "",
        isActive: department.isActive,
      });
    } else {
      form.reset(DEFAULT_VALUES);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, department]);

  const isPending =
    createDepartment.isPending || updateDepartment.isPending;

  const onSubmit = async (values: FormValues) => {
    try {
      const input = {
        companyId: values.companyId,
        code: values.code,
        name: values.name,
        description: values.description || null,
        isActive: values.isActive,
      };

      if (isEditing) {
        await updateDepartment.mutateAsync(input);
        toast.success("Department updated");
      } else {
        await createDepartment.mutateAsync(input);
        toast.success("Department created");
      }

      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Something went wrong",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Department" : "New Department"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="companyId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} disabled={isLoadingCompanies}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select company" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(companies ?? []).map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department Code *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. HR, ADMIN, SALES"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department Name *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter department name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="Enter department description"
                      {...field}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel className="font-normal cursor-pointer">
                    Active Department
                  </FormLabel>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={isPending}>
                {isPending
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Department"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
