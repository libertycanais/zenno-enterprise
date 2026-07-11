# MIGRATION_GUIDE — Liberty Tracker → Zenno Enterprise

> **Fase A, read-only.** Este guia mapeia *conceitos* do Liberty para o Zenno e propõe a **ordem de reconstrução** por fases. **Não é migração de código** — é reconstrução do zero orientada por conhecimento. Nenhum arquivo do Liberty vira dependência.
>
> Escopo imediato do Zenno = **Fase 1 (Bootstrap, só infraestrutura)**. As fases posteriores aqui são um *roteiro sugerido*, não autorização para implementá-las agora.

---

## 1. Princípio da migração

```
❌ Copiar código   →   ✅ Entender padrão → extrair boa prática → documentar → reconstruir melhor
```

O Liberty é **base de conhecimento**, não base de código. Cada item abaixo responde: *"o Liberty resolveu X assim; qual é a forma nativa do Zenno para X?"*.

## 2. Mapeamento conceito-a-conceito (o quê vira o quê)

| Conceito de domínio/infra | Liberty | Zenno (reconstruir como) | Fase Zenno |
|---|---|---|---|
| Monorepo | npm, sem workspaces | pnpm workspaces (+Turbo) | **1** |
| Framework API | NestJS (processo longo) | Hono (edge, stateless) | **1** |
| Runtime | Node.js | Cloudflare Workers | **1** |
| Acesso a dado | Prisma direto no service | Drizzle isolado em `packages/database` | **1** (config) |
| Banco | Postgres self-host | Supabase Postgres | **1** (wiring) |
| Isolamento tenant | `WHERE workspaceId` no app | **RLS** (policies no banco) | 2 |
| Auth humano | NextAuth beta + JWT caseiro | Supabase Auth | **1** (prep) / 2 |
| Auth máquina | API key SHA-256 | API key hasheada | 2 |
| Validação | class-validator + duplicada no front | Zod compartilhado (`packages/shared`) | **1** |
| Config/env | `@nestjs/config` + Joi | `packages/config` + Zod (fail-fast) | **1** |
| Fila async | BullMQ + Redis (mesmo processo) | Cloudflare Queues + consumer separado | **1** (binding) / 3 |
| Rate limit / contador | Redis janela fixa + memória | Durable Objects | 3 |
| Cache / flags leitura | Redis / `.env` | KV + `packages/config` | 2 |
| Métricas | em memória por processo | Analytics Engine / OTLP externo | **1** (scaffold) |
| Logs + correlation id | JSON logger + middleware | logger estruturado no Worker + correlation id | **1** |
| Segredos | `.env` cru | Supabase Vault / Workers secrets | **1** (env seccionado) |
| Crypto/PII | AES-256-GCM caseiro em coluna | Vault/KMS + hash só no envio | 2 |
| Registries de extensão | `MapRegistry` | Registry tipado em `packages/providers` | 2+ |
| Pipeline de ingestão | estágios NestJS | middleware Hono + contexto tipado | 2 |
| Forwarders | serviços atrás de `Forwarder` | `packages/providers` (contrato único) | 3 |
| Resiliência | CircuitBreaker + DLQ + Replay caseiros | retry/DLQ nativos de Queues + breaker fino | 3 |
| IA/heurística | workers determinísticos (fila 2ª) | consumers de Queue, AI real (OpenAI/Anthropic), flag-gated | 4 |
| UI | Next 16 SSR + Recharts | Next 15 + shadcn/ui + TanStack Query + RHF/Zod + Framer + Realtime | 2+ |
| Deploy | container + start:prod manual | Wrangler + GitHub Actions | **1** |

## 3. Ordem de reconstrução recomendada (roteiro)

### Fase 1 — Bootstrap (ESCOPO ATUAL — só infraestrutura)
Fundação Enterprise, **sem negócio**. Entregáveis:
1. pnpm monorepo: `apps/{web,api}` + `packages/{ui,shared,database,security,providers,config,types,utils,testing}`.
2. TypeScript strict + refs, ESLint, Prettier, Tailwind, EditorConfig, Husky, lint-staged, Vitest, Playwright.
3. `apps/api`: Hono + Cloudflare Workers (scaffold, health/version, logger + correlation id — **sem rotas de negócio**).
4. `apps/web`: Next 15 + React 19 + Tailwind + shadcn/ui (shell — **sem telas de produto**).
5. `packages/database`: Drizzle configurado + client Supabase conectado — **sem migrations**.
6. `packages/config`: env validado com Zod, seccionado (Frontend/Backend/Workers/Google/OpenAI/Anthropic/Stripe/Mercado Pago/WhatsApp).
7. `packages/shared`: schemas Zod base (fonte única client+server).
8. `.env.example` completo e seccionado.
9. GitHub Actions: Lint · Typecheck · Test · Build.
10. Quality gate: `pnpm lint · typecheck · test · build`.
11. Auth: **preparar** wiring Supabase Auth + placeholder RLS em `packages/security` — **sem telas**.
12. Async: **declarar** binding de Cloudflare Queue — **sem consumidor de negócio**.
13. README com instalação completa.

**PARAR e aguardar aprovação do CTO.**

### Fase 2 — Núcleo multi-tenant seguro (sugerido, NÃO agora)
RLS real no Supabase; membership N:N (user↔workspace+role); Supabase Auth conectado (telas); API keys de projeto; Zod compartilhado exercitado ponta a ponta.

### Fase 3 — Ingestão + forwarding (sugerido)
Pipeline de ingestão (middleware Hono, store-first, idempotência); Cloudflare Queues + consumer separado; providers de plataforma atrás de contrato único; resiliência via primitivas nativas + Durable Objects para rate limit.

### Fase 4 — Inteligência AI-Native (sugerido)
Consumers de Queue para capacidades de IA (OpenAI/Anthropic reais), sempre assíncronos e flag-gated, append-only, fora do caminho crítico — herda o *padrão* do Liberty, não o código.

## 4. Armadilhas do Liberty a evitar explicitamente na reconstrução

1. **Não** colocar worker no mesmo runtime/binding do HTTP (LT-04).
2. **Não** deixar regra de negócio importar o ORM direto (LT-09).
3. **Não** guardar métrica/contador em memória (LT-12) — impossível em Workers, e enganoso.
4. **Não** construir registry/breaker/flag sem consumidor real (meta-lição YAGNI).
5. **Não** deixar isolamento de tenant só no app (LT-05) — RLS desde o schema.
6. **Não** adiar observabilidade/auth/audit para uma "sprint de hardening" — nascer com eles.
7. **Não** modelar colunas que ninguém escreve (`requestPayload` fantasma).
8. **Não** deixar cobertura de teste parcial virar dívida permanente — gate forçado.

## 5. Acertos do Liberty a confirmar na reconstrução

Store-first · idempotência por chave natural · pipeline de estágios com contexto único · dois auth separados · PII cifrada + hash só no envio · fail-open consciente · config fail-fast · append-only para recomputo · correlation id atravessando fronteiras async · IA sempre assíncrona e fora do caminho crítico · compatibilidade aditiva como disciplina de evolução.

---

### Nota de conformidade
Este guia é **conhecimento**, não instrução de implementação da Fase 2+. A execução se limita à **Fase 1 (Bootstrap)** e só começa após reconexão ao repositório `zenno-enterprise` e aprovação do CTO. Liberty Tracker permanece 100% intocado.
