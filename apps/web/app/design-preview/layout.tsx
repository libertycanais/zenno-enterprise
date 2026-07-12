import type { Metadata } from "next";
import type { ReactNode } from "react";

// Server component wrapper so this route can export metadata while its content
// (interactive theme toggle, form, query demo) lives in a client component.
export const metadata: Metadata = {
  title: "Design System Foundation Preview — Zenno Enterprise",
  description: "Engineering/design-system preview. Not the Zenno product UI.",
};

export default function DesignPreviewLayout({ children }: { children: ReactNode }) {
  return children;
}
