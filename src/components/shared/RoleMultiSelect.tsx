import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";
import type { Role } from "@/api/roles.ts";

// Dropdown-based role picker, built on the same Popover + search + chips
// pattern as TechnicianMultiSelect.tsx -- the one established convention
// for "search, then remove the match from the list as a chip" in this
// codebase, now reused for roles instead of being reinvented per caller.
//
// Which roles are candidates (system vs. department-scoped) is a business
// rule that already differs by caller (PersonFormDialog's create flow,
// UserRolesDialog's edit flow) -- this component does not decide that. It
// only renders whatever `roles` it is handed, searches by name, and
// reports the selected id list back. Each caller keeps its own existing
// useRoles()/filtering logic untouched.
export function RoleMultiSelect({
  roles,
  value,
  onChange,
  disabled,
  disabledPlaceholder = "Select roles...",
  placeholder = "Select roles...",
  isLoading,
  isError,
}: {
  roles: Role[];
  value: string[];
  onChange: (roleIds: string[]) => void;
  disabled?: boolean;
  disabledPlaceholder?: string;
  placeholder?: string;
  isLoading?: boolean;
  isError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const byId = useMemo(() => new Map(roles.map((role) => [role.id, role])), [roles]);
  const selected = value.map((id) => byId.get(id)).filter((role): role is Role => !!role);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q ? roles.filter((role) => role.name.toLowerCase().includes(q)) : roles;
    return pool.filter((role) => !value.includes(role.id));
  }, [roles, query, value]);

  const add = (id: string) => {
    if (value.includes(id)) return;
    onChange([...value, id]);
    setQuery("");
  };

  const remove = (id: string) => onChange(value.filter((v) => v !== id));

  return (
    <div className="space-y-2">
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
            aria-expanded={open}
            disabled={disabled || isLoading || isError}
            className="w-full justify-between font-normal"
          >
            <span
              className={cn(
                "truncate",
                isError ? "text-destructive" : selected.length === 0 && "text-muted-foreground",
              )}
            >
              {disabled
                ? disabledPlaceholder
                : isError
                  ? "Unable to load roles"
                  : isLoading
                    ? "Loading roles..."
                    : selected.length > 0
                      ? `${selected.length} role${selected.length > 1 ? "s" : ""} selected`
                      : placeholder}
            </span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <div className="border-b p-2">
            <label htmlFor="role-multiselect-search" className="sr-only">
              Search roles
            </label>
            <Input
              id="role-multiselect-search"
              autoFocus
              placeholder="Search roles..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                // Radix's Popover already closes on Escape -- this just
                // stops Escape from also bubbling up and closing the
                // parent Dialog.
                if (event.key === "Escape") event.stopPropagation();
              }}
            />
          </div>

          <div className="max-h-60 overflow-y-auto p-1">
            {results.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                {roles.length === 0 ? "No roles available." : "No roles found."}
              </p>
            ) : (
              results.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => add(role.id)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
                >
                  <Check className="size-4 shrink-0 opacity-0" />
                  <span className="flex-1 truncate">{role.name}</span>
                  {role.isSystemRole && (
                    <Badge variant="secondary" className="shrink-0">
                      System
                    </Badge>
                  )}
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((role) => (
            <Badge key={role.id} variant="secondary" className="gap-1 pr-1">
              {role.name}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(role.id)}
                  className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10"
                  aria-label={`Remove ${role.name}`}
                >
                  <X className="size-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
