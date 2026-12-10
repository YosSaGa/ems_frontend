import { User } from "lucide-react";
import { cn } from "@/lib/utils.ts";

export function UserAvatar({ name: _name, className }: { name?: string | null; className?: string }) {
  void _name;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-7 shrink-0 rounded-full bg-primary/10 text-primary border border-primary/15 flex items-center justify-center",
        className,
      )}
    >
      <User className="size-3.5" aria-hidden="true" />
    </span>
  );
}
