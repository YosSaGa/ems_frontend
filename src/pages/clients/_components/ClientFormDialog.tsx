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
  DialogDescription,
} from "@/components/ui/dialog.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form.tsx";
import {
  useCreateClient,
  useUpdateClient,
  type Client,
  type UpdateClientInput,
} from "@/api/clients.ts";
import { ApiError } from "@/api/client.ts";

// [Clients page] Exactly the minimal field set from the v150 survey --
// Name is the only required column (crm.clients.name is NOT NULL with no
// default); the other six are the only ones anything downstream actually
// reads (ems-frontend's own project/job dropdowns, quotations.service.ts's
// detail query). Every other crm.clients column (status/pipelineStage/
// tags/assignedTo/dealValue/source/notes/website/industry) is intentionally
// not in this form -- not dropped from the schema, just out of scope here.
const schema = z.object({
  name: z.string().min(1, "Required"),
  companyName: z.string().optional(),
  email: z.union([z.literal(""), z.string().email("Enter a valid email")]).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const DEFAULT_VALUES: FormValues = {
  name: "",
  companyName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "",
};

// Blank-and-null are the same "no value" for diffing purposes -- a field
// loaded from the server as null and a freshly-blanked input are not a
// "change".
function normalize(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client | null;
}) {
  const isEditing = !!client;
  const createClient = useCreateClient();
  const updateClient = useUpdateClient(client?.id ?? "");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    if (client) {
      form.reset({
        name: client.name,
        companyName: client.companyName ?? "",
        email: client.email ?? "",
        phone: client.phone ?? "",
        address: client.address ?? "",
        city: client.city ?? "",
        country: client.country ?? "",
      });
    } else {
      form.reset(DEFAULT_VALUES);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client]);

  const onSubmit = async (values: FormValues) => {
    try {
      if (isEditing && client) {
        // PATCH only the fields that actually changed -- never resend the
        // whole form, per the task's own requirement.
        const fields = ["name", "companyName", "email", "phone", "address", "city", "country"] as const;
        const changed: UpdateClientInput = {};
        for (const key of fields) {
          if (normalize(values[key]) !== normalize(client[key])) {
            changed[key] = normalize(values[key]);
          }
        }
        if (Object.keys(changed).length === 0) {
          onOpenChange(false);
          return;
        }
        await updateClient.mutateAsync(changed);
        toast.success("Client updated");
      } else {
        await createClient.mutateAsync({
          name: values.name.trim(),
          companyName: normalize(values.companyName) || undefined,
          email: normalize(values.email) || undefined,
          phone: normalize(values.phone) || undefined,
          address: normalize(values.address) || undefined,
          city: normalize(values.city) || undefined,
          country: normalize(values.country) || undefined,
        });
        toast.success("Client created");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Something went wrong");
    }
  };

  const isPending = createClient.isPending || updateClient.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Client" : "New Client"}</DialogTitle>
          <DialogDescription>
            {isEditing ? "Update this client's contact details." : "Only the name is required -- fill in the rest later if needed."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Name <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="Client or company contact name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company name</FormLabel>
                  <FormControl>
                    <Input placeholder="Optional" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      {/* Plain text, not type="email" -- the browser's own
                          native constraint-validation API would otherwise
                          intercept submission (a silent native tooltip, not
                          part of the DOM) before react-hook-form's zod
                          resolver ever runs, so this dialog's own "Enter a
                          valid email" message never has a chance to show. */}
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="Optional" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} className="min-w-[120px]">
                {isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Client"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
