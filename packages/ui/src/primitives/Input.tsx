import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "../lib/cn";
import { focusRing, disabledState } from "../lib/variants";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-sm text-foreground",
      "placeholder:text-muted-foreground",
      focusRing,
      disabledState,
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
