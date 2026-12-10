import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils.ts";

export type MultiSelectFilter = (itemValue: string, query: string, textValue?: string) => boolean;

export type MultiSelectProps = {
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  disabled?: boolean;
  filter?: MultiSelectFilter;
  className?: string;
  children: ReactNode;
};

type MultiSelectContextValue = {
  value: string[];
  toggleValue: (itemValue: string) => void;
  removeValue: (itemValue: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  disabled: boolean;
  filter: MultiSelectFilter;
  labels: Record<string, string>;
  registerItem: (itemValue: string, label: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  hasMatches: boolean;
};

const defaultFilter: MultiSelectFilter = (itemValue, query, textValue) => {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  const target = (textValue ?? itemValue).toLocaleLowerCase();
  return target.includes(q) || itemValue.toLocaleLowerCase().includes(q);
};

const MultiSelectContext = createContext<MultiSelectContextValue | null>(null);

export function useMultiSelectContext() {
  const ctx = useContext(MultiSelectContext);
  if (!ctx) {
    throw new Error("MultiSelect subcomponents must be rendered inside <MultiSelect>");
  }
  return ctx;
}

export function MultiSelect({
  value: controlledValue,
  defaultValue = [],
  onValueChange,
  disabled = false,
  filter = defaultFilter,
  className,
  children,
}: MultiSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState<string[]>(defaultValue);
  const [open, setOpenState] = useState(false);
  const [query, setQuery] = useState("");
  const [labels, setLabels] = useState<Record<string, string>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue : uncontrolledValue;

  const setValue = useCallback(
    (next: string[]) => {
      if (!isControlled) setUncontrolledValue(next);
      onValueChange?.(next);
    },
    [isControlled, onValueChange],
  );

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (disabled && nextOpen) return;
      setOpenState(nextOpen);
      if (!nextOpen) setQuery("");
    },
    [disabled],
  );

  const toggleValue = useCallback(
    (itemValue: string) => {
      if (disabled) return;
      const exists = value.includes(itemValue);
      setValue(exists ? value.filter((v) => v !== itemValue) : [...value, itemValue]);
    },
    [disabled, setValue, value],
  );

  const removeValue = useCallback(
    (itemValue: string) => {
      if (disabled) return;
      setValue(value.filter((v) => v !== itemValue));
    },
    [disabled, setValue, value],
  );

  const registerItem = useCallback((itemValue: string, label: string) => {
    setLabels((prev) => (prev[itemValue] === label ? prev : { ...prev, [itemValue]: label }));
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, setOpen]);

  const hasMatches = useMemo(() => {
    const entries = Object.entries(labels);
    if (entries.length === 0) return true;
    return entries.some(([itemValue, label]) => filter(itemValue, query, label));
  }, [filter, labels, query]);

  const ctx = useMemo<MultiSelectContextValue>(
    () => ({
      value,
      toggleValue,
      removeValue,
      open,
      setOpen,
      query,
      setQuery,
      disabled,
      filter,
      labels,
      registerItem,
      inputRef,
      hasMatches,
    }),
    [disabled, filter, hasMatches, labels, open, query, registerItem, removeValue, setOpen, toggleValue, value],
  );

  return (
    <MultiSelectContext.Provider value={ctx}>
      <div ref={containerRef} className={cn("relative w-full", className)}>
        {children}
      </div>
    </MultiSelectContext.Provider>
  );
}
