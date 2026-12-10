import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { UserAvatar } from "@/components/shared/UserAvatar.tsx";
import type { TeamMember } from "@/api/team-members.ts";
import { cn } from "@/lib/utils.ts";

export function EmployeeCombobox({
  members,
  value,
  onChange,
  placeholder = "Choose an employee",
  className,
}: {
  members: TeamMember[] | undefined;
  value: string;
  onChange: (employeeId: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const displayName = (name: string | null | undefined) => name?.trim() || "Name not on file";

  const selected = useMemo(
    () => (members ?? []).find((m) => m.id === value) ?? null,
    [members, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = members ?? [];
    if (!q) return list;
    return list.filter((m) => {
      const name = (m.name ?? "").toLowerCase();
      const role = (m.role ?? "").toLowerCase();
      const dept = (m.department ?? "").toLowerCase();
      return name.includes(q) || role.includes(q) || dept.includes(q);
    });
  }, [members, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-label={placeholder}
          aria-expanded={open}
          className={cn("w-full justify-between font-normal bg-card h-9 px-3", className)}
        >
          {selected ? (
            <span className="flex items-center gap-2 min-w-0">
              <UserAvatar name={selected.name} className="size-5 text-[10px]" />
              <span className="truncate font-medium text-foreground">{displayName(selected.name)}</span>
              {selected.role && (
                <span className="truncate text-xs text-muted-foreground hidden sm:inline">· {selected.role}</span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground truncate">{placeholder}</span>
          )}
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground ml-2" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[280px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl p-0 shadow-lg">
        <div className="border-b border-border px-3 py-3">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/20">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search name, role or department"
              placeholder="Search name, role or department"
              className="h-10 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            />
          </div>
        </div>
        <div className="flex items-center justify-between px-4 pb-1 pt-3 text-xs text-muted-foreground">
          <span className="font-medium">Employees</span>
          <span aria-live="polite">{filtered.length} results</span>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">No employees match your search.</p>
          ) : (
            filtered.map((m) => {
              const isSelected = m.id === value;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={cn(
                    "flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected ? "bg-primary/10 text-primary" : "hover:bg-muted text-foreground",
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <UserAvatar name={m.name} className="size-9 shrink-0 text-xs" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{displayName(m.name)}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {[m.role, m.department].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </span>
                  </span>
                  {isSelected && <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
