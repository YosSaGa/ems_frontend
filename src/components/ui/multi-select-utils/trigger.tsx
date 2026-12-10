import type { InputHTMLAttributes, ReactNode } from "react";
import { ChevronDown, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils.ts";
import { useMultiSelectContext } from "./context.tsx";

export type MultiSelectTriggerProps = {
  className?: string;
  children?: ReactNode;
};

export function MultiSelectTrigger({ className, children }: MultiSelectTriggerProps) {
  const { open, setOpen, disabled, inputRef } = useMultiSelectContext();
  return (
    <div
      onClick={() => {
        if (disabled) return;
        setOpen(true);
        inputRef.current?.focus();
      }}
      className={cn(
        "flex min-h-10 w-full cursor-text items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm transition-shadow",
        "focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">{children}</div>
      <ChevronDown
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
          open && "rotate-180",
        )}
        aria-hidden="true"
      />
    </div>
  );
}

export type MultiSelectValueProps = {
  placeholder?: string;
  className?: string;
};

export function MultiSelectValue({ placeholder, className }: MultiSelectValueProps) {
  const { value, labels, removeValue, query, disabled } = useMultiSelectContext();
  const reducedMotion = useReducedMotion();

  if (value.length === 0) {
    if (query) return null;
    return placeholder ? (
      <span className={cn("pointer-events-none select-none text-xs text-muted-foreground", className)}>
        {placeholder}
      </span>
    ) : null;
  }

  return (
    <AnimatePresence initial={false}>
      {value.map((item) => {
        const label = labels[item] ?? item;
        return (
          <motion.span
            key={item}
            layout={!reducedMotion}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: reducedMotion ? 0 : 0.14 }}
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary",
              className,
            )}
          >
            <span className="truncate">{label}</span>
            {!disabled && (
              <button
                type="button"
                aria-label={`Remove ${label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  removeValue(item);
                }}
                className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              >
                <X className="size-2.5" aria-hidden="true" />
              </button>
            )}
          </motion.span>
        );
      })}
    </AnimatePresence>
  );
}

export type MultiSelectInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">;

export function MultiSelectInput({ className, onKeyDown, onFocus, ...props }: MultiSelectInputProps) {
  const { query, setQuery, setOpen, value, removeValue, disabled, inputRef } = useMultiSelectContext();

  return (
    <input
      ref={inputRef}
      type="text"
      disabled={disabled}
      value={query}
      onFocus={(e) => {
        setOpen(true);
        onFocus?.(e);
      }}
      onChange={(e) => {
        setQuery(e.target.value);
        setOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Backspace" && query === "" && value.length > 0) {
          removeValue(value[value.length - 1]);
        } else if (e.key === "Escape") {
          setOpen(false);
          e.currentTarget.blur();
        }
        onKeyDown?.(e);
      }}
      className={cn(
        "min-w-[60px] flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    />
  );
}
