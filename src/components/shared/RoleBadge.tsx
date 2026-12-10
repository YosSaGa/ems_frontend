import { cn } from "@/lib/utils.ts";

// Curated maritime/enterprise dot hues — deliberately excludes red/green/amber
// so role badges never collide with StatusBadge semantic colors.
const ROLE_DOT_COLORS = [
  "#1d4ed8", // Royal Blue
  "#0284c7", // Ocean Cyan
  "#0d9488", // Turquoise
  "#4f46e5", // Indigo
  "#7c3aed", // Violet
  "#475569", // Deep Slate
] as const;

function hashRoleColor(name: string): string {
  const key = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return ROLE_DOT_COLORS[hash % ROLE_DOT_COLORS.length];
}

export function RoleBadge({
  name,
  isSystem = false,
  count,
  className,
}: {
  name: string;
  isSystem?: boolean;
  count?: number;
  className?: string;
}) {
  const isAdminTier = isSystem || /\b(admin|super)\b/i.test(name);
  const isLeadTier = !isAdminTier && /\b(hr|approver|manager|director|lead|head)\b/i.test(name);

  const pillClass = isAdminTier
    ? "border-[#0a192f]/20 bg-[#0a192f]/[0.07] text-[#0a192f]"
    : isLeadTier
      ? "border-[#0f766e]/25 bg-[#0f766e]/[0.08] text-[#0f766e]"
      : "border-border bg-card text-foreground";

  const dotColor = isAdminTier ? "#0a192f" : isLeadTier ? "#14b8a6" : hashRoleColor(name);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0",
        pillClass,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <span>{name}</span>
      {count !== undefined && (
        <span className="font-mono-nums opacity-90">· {count}</span>
      )}
    </span>
  );
}
