import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";
import { useTeamMembers, type TeamMember } from "@/api/team-members.ts";

// Searchable multi-select for assigning technicians (hr.team_members) to a
// Work Order -- replaces the old raw "paste a team member UUID" text field.
// Reused as-is by both the Create and Edit Work Order forms: the caller only
// owns `value` (the selected team member ids) and hands back the same shape
// on `onChange`, so this component has no idea whether it's creating or
// editing. Search is by name only (team_members has no employee/code field
// to search by -- see hr.team_members in database/schema.sql); team-member
// codes will be included automatically once such a field exists, since this
// filters on whatever `matches()` below checks.
export function TechnicianMultiSelect({
  value,
  onChange,
  disabled,
  placeholder = "Search technicians by name...",
}: {
  value: string[];
  onChange: (teamMemberIds: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const { data: teamMembers, isLoading } = useTeamMembers();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Only active TECHNICIANS are offered -- assigning a deactivated employee,
  // or a real Staff account that isn't a technician (hr.team_members.
  // is_technician, v76), to job work was never the intent (per the entry-
  // point-rules task: "wherever a job part or its parent work order context
  // can be assigned to a person, the picker should only offer people with
  // is_technician = true -- not every Staff account"). An already-selected
  // non-technician/inactive person (e.g. reassigned or deactivated after
  // being assigned) still renders as a chip via `byId` below, just can't be
  // re-added from the dropdown.
  const active = useMemo(() => (teamMembers ?? []).filter((m) => m.status === "active" && m.isTechnician), [teamMembers]);
  const byId = useMemo(() => new Map((teamMembers ?? []).map((m) => [m.id, m])), [teamMembers]);
  const selected = value.map((id) => byId.get(id)).filter((m): m is TeamMember => !!m);

  const matches = (m: TeamMember, q: string) => m.name.toLowerCase().includes(q);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q ? active.filter((m) => matches(m, q)) : active;
    return pool.filter((m) => !value.includes(m.id)).slice(0, 50);
  }, [active, query, value]);

  const add = (id: string) => {
    // Belt-and-suspenders against duplicate selection -- `results` already
    // excludes ids already in `value`, so this only matters if `add` is
    // ever called from somewhere else later.
    if (value.includes(id)) return;
    onChange([...value, id]);
    setQuery("");
  };
  const remove = (id: string) => onChange(value.filter((v) => v !== id));

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="w-full justify-between font-normal"
          >
            <span className={cn(selected.length === 0 && "text-muted-foreground")}>
              {selected.length > 0 ? `${selected.length} technician${selected.length > 1 ? "s" : ""} selected` : placeholder}
            </span>
            <ChevronsUpDown className="w-4 h-4 opacity-50 shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <div className="p-2 border-b">
            <Input
              autoFocus
              placeholder="Search by name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Radix's Popover already closes on Escape; this just stops
                // Escape from also bubbling up and closing the parent Dialog.
                if (e.key === "Escape") e.stopPropagation();
              }}
            />
          </div>
          <div className="max-h-60 overflow-y-auto p-1">
            {isLoading ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">Loading technicians...</p>
            ) : results.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                {active.length === 0 ? "No active technicians found." : "No matching technicians."}
              </p>
            ) : (
              results.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => add(m.id)}
                  className="w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left cursor-pointer hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground outline-none"
                >
                  <Check className="w-4 h-4 shrink-0 opacity-0" />
                  <span className="flex-1 truncate">{m.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{m.role}</span>
                </button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((m) => (
            <Badge key={m.id} variant="secondary" className="gap-1 pr-1">
              {m.name}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  className="ml-0.5 rounded-full hover:bg-foreground/10 p-0.5 cursor-pointer"
                  aria-label={`Remove ${m.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
