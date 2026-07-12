import { forwardRef, type LabelHTMLAttributes } from "react";
import { cn } from "../lib/cn";
import { disabledState } from "../lib/variants";

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement>;

/** Plain semantic <label>; accessibility comes from the required `htmlFor`. */
export const Label = forwardRef<HTMLLabelElement, LabelProps>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "text-sm font-medium leading-none text-foreground",
      "peer-disabled:cursor-not-allowed",
      disabledState,
      className,
    )}
    {...props}
  />
));
Label.displayName = "Label";
