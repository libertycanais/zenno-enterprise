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
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), "utf8");

const allFiles = walk(root).map(toPosix);
const packageJsonFiles = allFiles.filter((f) => f.endsWith("/package.json"));
// Production source only (excludes test/ and non-package/app code).
const prodSources = allFiles.filter(
  (f) =>
    /\.(ts|tsx)$/.test(f) &&
    (f.includes("/apps/") || f.includes("/packages/")) &&
    f.includes("/src/"),
);
// apps/web uses app/ + components/ + lib/ (Next.js convention), not /src/.
const webSources = allFiles.filter(
  (f) =>
    /\.(ts|tsx)$/.test(f) &&
    f.includes("/apps/web/") &&
    /\/(app|components|lib)\//.test(f) &&
    !f.includes("/apps/web/test/"),
);

interface Manifest {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}
const manifest = (file: string): Manifest => JSON.parse(readFileSync(file, "utf8")) as Manifest;
const depsOf = (m: Manifest): string[] => [
  ...Object.keys(m.dependencies ?? {}),
  ...Object.keys(m.devDependencies ?? {}),
];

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
const APP_PACKAGES = ["@zenno/api", "@zenno/workers", "@zenno/web"];

describe("architecture fitness — legacy & domain (1-6)", () => {
  it("declares no forbidden legacy dependencies (Redis/BullMQ/Prisma/NestJS)", () => {
    for (const file of packageJsonFiles) {
      const deps = depsOf(manifest(file));
      for (const forbidden of FORBIDDEN_DEPS) {
        expect(deps, `${file} must not depend on ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("has no forbidden imports and no Liberty Tracker reference in source", () => {
    for (const file of prodSources) {
      const content = readFileSync(file, "utf8");
      for (const pattern of FORBIDDEN_IMPORTS) {
        expect(pattern.test(content), `${file} must not match ${String(pattern)}`).toBe(false);
      }
    }
  });

  it("contains no business-domain module implementations", () => {
    for (const scope of [
      "apps/api/src",
      "apps/workers/src",
      "apps/web/app",
      "apps/web/components",
    ]) {
      for (const moduleName of FORBIDDEN_BUSINESS_MODULES) {
        expect(existsSync(resolve(root, scope, moduleName))).toBe(false);
        expect(existsSync(resolve(root, scope, "modules", moduleName))).toBe(false);
      }
    }
  });
});

describe("architecture fitness — package boundaries (7-11)", () => {
  it("has no app-to-app source imports", () => {
    for (const file of prodSources.filter((f) => f.includes("/apps/"))) {
      const content = readFileSync(file, "utf8");
      for (const app of APP_PACKAGES) {
        expect(content.includes(`"${app}"`), `${file} must not import app ${app}`).toBe(false);
      }
      expect(/from\s+["'][^"']*\/apps\//.test(content), `${file} must not reach into apps/`).toBe(
        false,
      );
    }
  });

  it("has no shared-package-to-app imports", () => {
    for (const file of prodSources.filter((f) => f.includes("/packages/"))) {
      const content = readFileSync(file, "utf8");
      for (const app of APP_PACKAGES) {
        expect(content.includes(`"${app}"`), `${file} (package) must not import app ${app}`).toBe(
          false,
        );
      }
      expect(/from\s+["'][^"']*\/apps\//.test(content), `${file} must not reach into apps/`).toBe(
        false,
      );
    }
  });

  it("has no production import of @zenno/testing", () => {
    for (const file of prodSources) {
      expect(
        readFileSync(file, "utf8").includes("@zenno/testing"),
        `${file} must not import @zenno/testing`,
      ).toBe(false);
    }
  });

  it("has no deep imports into @zenno package internals", () => {
    const deep = /from\s+["']@zenno\/[a-z]+\/[^"']/;
    for (const file of [
      ...prodSources,
      ...allFiles.filter(
        (f) => /\/test\/.*\.ts$/.test(f) && (f.includes("/apps/") || f.includes("/packages/")),
      ),
    ]) {
      expect(
        deep.test(readFileSync(file, "utf8")),
        `${file} must not deep-import @zenno internals`,
      ).toBe(false);
    }
  });

  it("has an acyclic shared package dependency graph", () => {
    const graph = new Map<string, string[]>();
    for (const file of packageJsonFiles.filter((f) => f.includes("/packages/"))) {
      const m = manifest(file);
      if (!m.name) continue;
      graph.set(
        m.name,
        depsOf(m).filter((d) => d.startsWith("@zenno/")),
      );
    }
    const WHITE = 0,
      GRAY = 1,
      BLACK = 2;
    const color = new Map<string, number>();
    const visit = (node: string): boolean => {
      color.set(node, GRAY);
      for (const dep of graph.get(node) ?? []) {
        const c = color.get(dep) ?? WHITE;
        if (c === GRAY) return true;
        if (c === WHITE && visit(dep)) return true;
      }
      color.set(node, BLACK);
      return false;
    };
    let cyclic = false;
    for (const node of graph.keys())
      if ((color.get(node) ?? WHITE) === WHITE && visit(node)) cyclic = true;
    expect(cyclic, "shared packages must not form a dependency cycle").toBe(false);
  });
});

describe("architecture fitness — canonical contracts (12-13)", () => {
  it("has exactly one canonical envelope contract owner (@zenno/types)", () => {
    const owners = prodSources.filter((f) =>
      /export const messageEnvelopeSchema/.test(readFileSync(f, "utf8")),
    );
    expect(owners).toHaveLength(1);
    expect(owners[0]).toContain("packages/types/");
  });

  it("has exactly one canonical schema-version authority (@zenno/types)", () => {
    const owners = prodSources.filter((f) =>
      /export const SUPPORTED_SCHEMA_VERSION/.test(readFileSync(f, "utf8")),
    );
    expect(owners).toHaveLength(1);
    expect(owners[0]).toContain("packages/types/");
  });
});

describe("architecture fitness — DB runtime wiring & tenant security (14-18)", () => {
  it("wires the DB-backed idempotency acceptor into the queue worker", () => {
    const index = read("apps/workers/src/index.ts");
    expect(index).toContain("createDatabaseIdempotencyAcceptor");
    expect(index).toContain("@zenno/database");
  });

  it("has removed the B.3 idempotency runtime stub", () => {
    const index = read("apps/workers/src/index.ts");
    expect(index).not.toContain("foundationAcceptor");
    expect(index).not.toMatch(/accept:\s*\(\)\s*=>\s*Promise\.resolve\("accepted"\)/);
  });

  it("keeps the tenant transaction boundary mandatory for DB operations", () => {
    expect(read("packages/database/src/idempotency.ts")).toContain("withTenantTransaction");
    expect(read("packages/database/src/repository.ts")).toContain("withTenantTransaction");
    expect(read("packages/database/src/acceptor.ts")).toContain("recordEvent");
  });

  it("preserves the canonical RLS policy and transaction-local tenant context contract", () => {
    const contracts = read("packages/database/src/contracts.ts");
    expect(contracts).toContain('TENANT_CONTEXT_GUC = "app.workspace_id"');
    expect(contracts).toContain("current_setting(");
    expect(contracts).toContain("force row level security");
    expect(contracts).toContain("with check");
    expect(contracts).toMatch(/set_config\([^)]*workspace_id::text,\s*true\)/);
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

const FORBIDDEN_SECRET_IDENTIFIERS = [
  "DATABASE_URL",
  "SERVICE_ROLE",
  "service_role",
  "CLOUDFLARE_API_TOKEN",
  "JWT_SECRET",
  "API_SECRET",
];

describe("architecture fitness — frontend foundation (19-22)", () => {
  it("@zenno/ui does not depend on database/security/providers or DB drivers", () => {
    const uiManifest = packageJsonFiles.find((f) => f.endsWith("packages/ui/package.json"));
    expect(uiManifest).toBeDefined();
    const deps = depsOf(manifest(uiManifest as string));
    for (const forbidden of [
      "@zenno/database",
      "@zenno/security",
      "@zenno/providers",
      "drizzle-orm",
      "postgres",
    ]) {
      expect(deps, `@zenno/ui must not depend on ${forbidden}`).not.toContain(forbidden);
    }
  });

  it("apps/web does not directly depend on DB/secret-adjacent @zenno packages", () => {
    const webManifest = manifest(resolve(root, "apps/web/package.json"));
    const deps = depsOf(webManifest);
    for (const forbidden of ["@zenno/database", "@zenno/security", "@zenno/providers"]) {
      expect(deps, `apps/web must not directly depend on ${forbidden}`).not.toContain(forbidden);
    }
  });

  it("has no forbidden secret identifiers in apps/web source", () => {
    for (const file of webSources) {
      const content = readFileSync(file, "utf8");
      for (const identifier of FORBIDDEN_SECRET_IDENTIFIERS) {
        expect(content.includes(identifier), `${file} must not reference ${identifier}`).toBe(
          false,
        );
      }
    }
  });

  it("apps/web is free of app-to-app imports (mirrors rule 7 for app/ + components/)", () => {
    for (const file of webSources) {
      const content = readFileSync(file, "utf8");
      for (const app of APP_PACKAGES.filter((a) => a !== "@zenno/web")) {
        expect(content.includes(`"${app}"`), `${file} must not import app ${app}`).toBe(false);
      }
    }
  });
});
