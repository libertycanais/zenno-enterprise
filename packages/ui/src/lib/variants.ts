/**
 * Shared focus-visible + accessibility class fragment for interactive
 * primitives — keyboard focus must always be visibly indicated (B.5
 * accessibility foundation). Applied consistently instead of re-declared
 * per component.
 */
export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const disabledState = "disabled:pointer-events-none disabled:opacity-50";
