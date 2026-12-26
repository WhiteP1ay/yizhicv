import { cn } from "cn";

export function Loading({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-mono text-xs tracking-wide text-slate-400 select-none",
        className,
      )}
    >
      loading
    </span>
  );
}
