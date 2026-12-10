import { useEffect, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { useMultiSelectContext } from "./context.tsx";

export type MultiSelectListProps = {
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
};

export function MultiSelectList({ ariaLabel, className, children }: MultiSelectListProps) {
  return (
    <div
      role="listbox"
      aria-multiselectable="true"
      aria-label={ariaLabel}
      className={cn("max-h-60 overflow-y-auto p-1", className)}
    >
      {children}
    </div>
  );
}

export type MultiSelectGroupProps = {
  className?: string;
  children: ReactNode;
};

export function MultiSelectGroup({ className, children }: MultiSelectGroupProps) {
  return <div className={cn("py-0.5", className)}>{children}</div>;
}

export type MultiSelectLabelProps = {
  className?: string;
  children: ReactNode;
};

export function MultiSelectLabel({ className, children }: MultiSelectLabelProps) {
  return (
    <div className={cn("px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground", className)}>
      {children}
    </div>
  );
}

export type MultiSelectItemProps = {
  value: string;
  textValue?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
};

export function MultiSelectItem({
  value: itemValue,
  textValue,
  disabled = false,
  className,
  children,
}: MultiSelectItemProps) {
  const { value, toggleValue, query, filter, registerItem } = useMultiSelectContext();

  useEffect(() => {
    registerItem(itemValue, textValue ?? itemValue);
  }, [itemValue, registerItem, textValue]);

  if (!filter(itemValue, query, textValue)) {
    return null;
  }

  const isSelected = value.includes(itemValue);

  return (
    <button
      type="button"
      role="option"
      aria-selected={isSelected}
      disabled={disabled}
      onClick={() => toggleValue(itemValue)}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
        "hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
        isSelected && "bg-primary/5 font-medium text-primary",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {isSelected && <Check className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
    </button>
  );
}

export type MultiSelectSeparatorProps = {
  className?: string;
};

export function MultiSelectSeparator({ className }: MultiSelectSeparatorProps) {
  return <div role="separator" className={cn("my-1 h-px bg-border", className)} />;
}

export type MultiSelectEmptyProps = {
  className?: string;
  children: ReactNode;
};

export function MultiSelectEmpty({ className, children }: MultiSelectEmptyProps) {
  const { hasMatches, query } = useMultiSelectContext();
  if (hasMatches && query.trim().length > 0) return null;
  if (hasMatches && query.trim().length === 0) return null;

  return (
    <div className={cn("py-5 text-center text-xs text-muted-foreground", className)}>
      {children}
    </div>
  );
}
