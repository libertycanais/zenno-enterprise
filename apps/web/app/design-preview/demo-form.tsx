"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { demoSearchSchema, type DemoSearchInput } from "@zenno/shared";
import { Button, Input, Label } from "@zenno/ui";

/**
 * Proves the React Hook Form + Zod + @zenno/shared wiring. Not a real search —
 * submission just echoes the validated value locally.
 */
export function DemoForm() {
  const [submitted, setSubmitted] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DemoSearchInput>({ resolver: zodResolver(demoSearchSchema) });

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={handleSubmit((values) => setSubmitted(values.query))}
      noValidate
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="demo-query">Demo query (RHF + Zod validation)</Label>
        <Input
          id="demo-query"
          placeholder="Type something…"
          aria-invalid={Boolean(errors.query)}
          aria-describedby={errors.query ? "demo-query-error" : undefined}
          {...register("query")}
        />
        {errors.query ? (
          <p id="demo-query-error" role="alert" className="text-sm text-destructive">
            {errors.query.message}
          </p>
        ) : null}
      </div>
      <Button type="submit" className="self-start">
        Validate
      </Button>
      {submitted ? (
        <p className="text-sm text-muted-foreground" data-testid="demo-form-result">
          Validated value: <span className="font-medium text-foreground">{submitted}</span>
        </p>
      ) : null}
    </form>
  );
}
