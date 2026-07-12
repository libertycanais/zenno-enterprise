"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge, Skeleton } from "@zenno/ui";

const DEMO_ITEMS = ["Button", "Input", "Label", "Card", "Badge", "Separator", "Skeleton"];

/** Simulates an async load to prove the TanStack Query wiring — not real data. */
async function fetchDemoItems(): Promise<string[]> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return DEMO_ITEMS;
}

export function AsyncDemo() {
  const { data, isLoading } = useQuery({
    queryKey: ["design-preview-demo-items"],
    queryFn: fetchDemoItems,
  });

  if (isLoading) {
    return (
      <div className="flex flex-wrap gap-2" data-testid="async-demo-loading">
        {DEMO_ITEMS.map((item) => (
          <Skeleton key={item} className="h-6 w-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2" data-testid="async-demo-loaded">
      {data?.map((item) => (
        <Badge key={item} variant="outline">
          {item}
        </Badge>
      ))}
    </div>
  );
}
