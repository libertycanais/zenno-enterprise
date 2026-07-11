# packages/

Shared workspace packages. **Placeholders only in B.1** — real code lands mostly in **phase B.4 (Shared Packages)** (and B.3 for `database`).

| Package      | Purpose                                               | Created in |
| ------------ | ----------------------------------------------------- | ---------- |
| `shared/`    | Canonical event contracts, Zod schemas, Result/Either | B.4        |
| `providers/` | Capability-typed provider interfaces                  | B.4        |
| `security/`  | Auth verify, RBAC evaluator, crypto/envelope ports    | B.4        |
| `database/`  | Drizzle + Supabase client, repository ports           | B.3        |
| `ui/`        | shadcn/ui design system, theme                        | B.5        |
| `types/`     | Pure shared types/enums                               | B.4        |
| `config/`    | Zod-validated env, feature-flag client                | B.2/B.4    |
| `utils/`     | Pure helpers                                          | B.4        |
| `testing/`   | Vitest/Playwright harness, RLS fitness tests          | B.3/B.4    |

Layering DAG and compile-time import boundaries (ADR Z-018) are enforced once these packages exist. No package code exists yet.
