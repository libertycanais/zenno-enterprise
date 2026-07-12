import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        "animate-pulse rounded-[var(--radius-md)] bg-surface-muted motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
