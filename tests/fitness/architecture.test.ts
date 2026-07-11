import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join, sep } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const IGNORED_DIRS = new Set(["node_modules", ".git", ".next", "dist", ".turbo", "coverage"]);

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const toPosix = (p: string): string => p.split(sep).join("/");

const allFiles = walk(root).map(toPosix);
const packageJsonFiles = allFiles.filter((f) => f.endsWith("/package.json"));
const appPackageSources = allFiles.filter(
  (f) =>
    /\.(ts|tsx)$/.test(f) &&
    (f.includes("/apps/") || f.includes("/packages/")) &&
    f.includes("/src/"),
);

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function depsOf(file: string): string[] {
  const parsed = JSON.parse(readFileSync(file, "utf8")) as Manifest;
  return [...Object.keys(parsed.dependencies ?? {}), ...Object.keys(parsed.devDependencies ?? {})];
}

const FORBIDDEN_DEPS = [
  "redis",
  "ioredis",
  "bullmq",
  "prisma",
  "@prisma/client",
  "@nestjs/core",
  "@nestjs/common",
];

const FORBIDDEN_IMPORTS = [
  /from\s+["']redis["']/,
  /from\s+["']ioredis["']/,
  /from\s+["']bullmq["']/,
  /from\s+["']@prisma\//,
  /from\s+["']@nestjs\//,
  /from\s+["'][^"']*liberty[^"']*["']/i,
];

const FORBIDDEN_BUSINESS_MODULES = [
  "brain",
  "marketing",
  "billing",
  "copilot",
  "executive",
  "automation",
  "crm",
  "pipeline",
];

describe("architecture fitness (B.2)", () => {
  it("declares no forbidden legacy dependencies (Redis/BullMQ/Prisma/NestJS)", () => {
    for (const file of packageJsonFiles) {
      const deps = depsOf(file);
      for (const forbidden of FORBIDDEN_DEPS) {
        expect(deps, `${file} must not depend on ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("has no forbidden imports and no Liberty Tracker dependency in source", () => {
    for (const file of appPackageSources) {
      const content = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_IMPORTS) {
        expect(pattern.test(content), `${file} must not match ${String(pattern)}`).toBe(false);
      }
    }
  });

  it("contains no business module implementations", () => {
    for (const scope of ["apps/api/src", "apps/workers/src"]) {
      for (const moduleName of FORBIDDEN_BUSINESS_MODULES) {
        expect(existsSync(resolve(root, scope, moduleName))).toBe(false);
        expect(existsSync(resolve(root, scope, "modules", moduleName))).toBe(false);
      }
    }
  });

  it("keeps the frozen architecture baseline present", () => {
    for (const doc of [
      "ZENNO_ENTERPRISE_BASELINE_v1.0.md",
      "ARCHITECTURE_DECISION_LOG.md",
      "IMPLEMENTATION_CHECKLIST.md",
      "ARCHITECTURE_RC1_AMENDMENTS.md",
    ]) {
      expect(existsSync(resolve(root, "docs/architecture", doc))).toBe(true);
    }
  });
});

function readSource(relativePath: string): string {
  return readFileSync(resolve(root, relativePath), "utf8");
}

describe("architecture fitness (B.3)", () => {
  it("has no global mutable tenant/workspace context", () => {
    const pattern = /\b(let|var)\s+[A-Za-z0-9_]*(tenant|workspace)[A-Za-z0-9_]*\s*=/i;
    for (const file of appPackageSources) {
      expect(
        pattern.test(readFileSync(file, "utf8")),
        `${file} must not hold mutable tenant state`,
      ).toBe(false);
    }
  });

  it("routes repository/idempotency tenant operations through the approved transaction boundary", () => {
    expect(readSource("apps/api/src/db/repository.ts")).toContain("withTenantTransaction");
    expect(readSource("apps/api/src/db/idempotency.ts")).toContain("withTenantTransaction");
  });

  it("preserves the canonical RLS policy and transaction-local tenant context contract", () => {
    const contracts = readSource("apps/api/src/db/contracts.ts");
    expect(contracts).toContain('TENANT_CONTEXT_GUC = "app.workspace_id"');
    expect(contracts).toContain("current_setting(");
    expect(contracts).toContain("::uuid");
    expect(contracts).toContain("force row level security");
    expect(contracts).toContain("with check");
    // transaction-local (is_local => true), never a session-global tenant setting
    expect(contracts).toMatch(/set_config\([^)]*workspace_id::text,\s*true\)/);
  });
});
