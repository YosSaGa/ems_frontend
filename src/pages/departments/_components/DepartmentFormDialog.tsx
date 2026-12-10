import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form.tsx";
import { useCompanies } from "@/api/companies.ts";
import { useCreateDepartment, useUpdateDepartment, type Department } from "@/api/departments.ts";
import { ApiError } from "@/api/client.ts";

const schema = z.object({
  companyId: z.string().min(1, "Company is required"),
  code: z.string().trim().min(1, "Code is required"),
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export function DepartmentFormDialog({
  open,
  onOpenChange,
  department,
  defaultCompanyId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department?: Department | null;
  defaultCompanyId?: string;
}) {
  const isEditing = !!department;
  const { data: companies, isLoading: companiesLoading, isError: companiesError, refetch: retryCompanies } = useCompanies(true);
  const createDepartment = useCreateDepartment();
  const updateDepartment = useUpdateDepartment(department?.id ?? "");
  const [pendingDepartment, setPendingDepartment] = useState<FormValues | null>(null);
  const savingRef = useRef(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { companyId: defaultCompanyId ?? "", code: "", name: "", description: "" },
  });

  useEffect(() => {
    if (!open) return;
    setPendingDepartment(null);
    form.reset(
      department
        ? { companyId: department.companyId, code: department.code, name: department.name, description: department.description ?? "" }
        : { companyId: defaultCompanyId ?? "", code: "", name: "", description: "" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, department?.id, defaultCompanyId]);

  const saveDepartment = async (values: FormValues) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      if (isEditing) {
        await updateDepartment.mutateAsync({ companyId: values.companyId, code: values.code, name: values.name, description: values.description || null });
        toast.success("Department updated");
      } else {
        await createDepartment.mutateAsync({ companyId: values.companyId, code: values.code, name: values.name, description: values.description || null, isActive: true });
        toast.success("Department created");
      }
      setPendingDepartment(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      savingRef.current = false;
    }
  };

  const onSubmit = (values: FormValues) => {
    if (isEditing) void saveDepartment(values);
    else setPendingDepartment(values);
  };

  const isPending = createDepartment.isPending || updateDepartment.isPending;

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!savingRef.current) onOpenChange(next); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Department" : "New Department"}</DialogTitle>
          <DialogDescription>Department code and name must be unique system-wide.</DialogDescription>
        </DialogHeader>
        {companiesError && <div role="alert" className="text-sm text-destructive">Could not load companies. <Button type="button" variant="outline" size="sm" onClick={() => void retryCompanies()}>Try again</Button></div>}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
            <FormField control={form.control} name="companyId" render={({ field }) => (
              <FormItem>
                <FormLabel>Company *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={companiesLoading}>
                  <FormControl><SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger></FormControl>
                  <SelectContent>{(companies ?? []).map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="code" render={({ field }) => (
              <FormItem><FormLabel>Code *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem><FormLabel>Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl></FormItem>
            )} />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
              <Button type="submit" disabled={isPending || companiesLoading || companiesError}>{isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Department"}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
      <Dialog open={pendingDepartment !== null} onOpenChange={(next) => { if (!next && !savingRef.current) setPendingDepartment(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Confirm new department</DialogTitle><DialogDescription>Check the company, code and name before creating this department.</DialogDescription></DialogHeader>
          {pendingDepartment && <dl className="space-y-3 rounded-lg border bg-muted/20 p-4 text-sm">
            <div><dt className="text-xs text-muted-foreground">Company</dt><dd className="mt-1 break-words font-medium">{companies?.find((company) => company.id === pendingDepartment.companyId)?.name ?? "Company unavailable"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Code</dt><dd className="mt-1 break-words font-medium">{pendingDepartment.code}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Name</dt><dd className="mt-1 break-words font-medium">{pendingDepartment.name}</dd></div>
            {pendingDepartment.description?.trim() && <div><dt className="text-xs text-muted-foreground">Description</dt><dd className="mt-1 break-words">{pendingDepartment.description.trim()}</dd></div>}
          </dl>}
          <DialogFooter><Button type="button" variant="outline" disabled={isPending} onClick={() => setPendingDepartment(null)}>Back to edit</Button><Button type="button" disabled={isPending || companiesError || !companies?.some((company) => company.id === pendingDepartment?.companyId)} onClick={() => { if (pendingDepartment) void saveDepartment(pendingDepartment); }}>{isPending ? "Creating..." : "Confirm and create"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
