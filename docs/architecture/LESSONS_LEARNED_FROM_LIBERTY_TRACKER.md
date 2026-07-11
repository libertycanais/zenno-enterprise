# LESSONS_LEARNED_FROM_LIBERTY_TRACKER

> **Fase A — Engenharia Reversa (somente conhecimento).**
> Documento produzido pela análise *read-only* do repositório `liberty-tracker`. **Nenhuma linha de código do Liberty Tracker foi ou será migrada, copiada ou adaptada.** Este arquivo é uma base de conhecimento para a reconstrução independente do **Zenno Enterprise** (Hono + Cloudflare Workers + Drizzle + Supabase + pnpm monorepo).
>
> Regra de ouro que orienta cada recomendação: **Entender padrões → Extrair boas práticas → Documentar → Reconstruir melhor.** Nunca copiar.

---

## 0. Sumário executivo (o que vale ouro para o Zenno)

1. **A maior lição não é uma feature — é uma incompatibilidade de modelo de execução.** O Liberty Tracker é um **processo NestJS stateful e de vida longa**: ele hospeda o worker de fila (BullMQ) *dentro do mesmo processo* da API HTTP, guarda métricas *em memória*, e usa *uma conexão Redis compartilhada* para rate limit, sessão e health. **Cloudflare Workers é o oposto: efêmero, sem estado entre requisições, sem processo de background, sem socket TCP persistente para Redis/Postgres.** Portanto, ~40% dos "acertos de infraestrutura" do Liberty **não podem ser portados** — precisam ser re-resolvidos com primitivas nativas de Workers (Cloudflare Queues, Durable Objects, KV, Hyperdrive/pooling, sink externo de métricas). Ver §2 e §14.
2. **Padrões que valem a pena reconstruir (conceitualmente):** ingestão *store-first* (gravar antes de reenviar), idempotência por chave natural, registries de extensão (`register/get/list`), pipeline de estágios com contexto único, separação rígida "negócio nunca chama `fetch` externo direto", criptografia de PII em repouso + hash só no momento do envio, dois mecanismos de auth distintos (usuário vs. máquina), degradação graciosa ("fail-open" onde a proteção é secundária).
3. **Dívidas técnicas do Liberty que o Zenno deve nascer sem:** worker no mesmo processo, métricas em memória, testes só parciais (módulos legados sem cobertura), `RolesGuard`/circuit breaker "prontos mas não conectados" por muito tempo, ausência de refresh token, ausência de audit log, segredos só em `.env`.
4. **O Zenno já escolheu resolver por design o que o Liberty resolveu por sprint de hardening:** RLS (multi-tenant no banco, não só no app), Zero Trust, Observability First, Security by Design, Feature Flags — todos são *reações diretas* às dores catalogadas aqui.

---

## 1. Arquitetura (como o Liberty é, em uma página)

**Formato:** monorepo (npm, sem workspaces) com dois apps deployáveis:

- `apps/api` — **NestJS 11** (git submodule próprio), Prisma 7 sobre PostgreSQL 16, BullMQ sobre Redis 7. Padrão modular Controller → Service → Prisma (sem camada Repository dedicada).
- `apps/dashboard` — **Next.js 16 / React 19**, majoritariamente Server Components, NextAuth v5 beta (Credentials → delega login ao backend). Não tem banco próprio.
- `infrastructure/docker` — Postgres + Redis via docker-compose.

**Domínio:** tracking server-side de conversões de anúncios (Meta CAPI, GA4 MP, Google Ads + Tier 2: TikTok/Microsoft/LinkedIn/Pinterest). Multi-tenant: `Workspace` (tenant) → `Project` (funil/site, carrega API key + credenciais).

**Fluxo canônico:**
```
snippet (browser) --POST /events (x-api-key)--> API
  API grava Event no Postgres (fonte da verdade)  ← store-first
  API enfileira 1 job por credencial ativa (BullMQ)
  API responde 201 rápido
  worker (mesmo processo) reenvia server-side a cada plataforma
  worker grava EventForward (SUCCESS/FAILED, attempt++)
```

**Peças transversais (todas `@Global()` no Nest):** Prisma, Crypto (AES-256-GCM + SHA-256), Redis, Config tipada (Joi no boot), Domain Events (pub/sub em processo), Feature Flags (`.env`), Observability (health/metrics/logs).

**Evolução por camadas aditivas (diretriz "estender, nunca substituir"):** Tracker Engine (Visitor/Session/Attribution) → Event Pipeline de estágios → Attribution durável (append-only `Touchpoint`) → Plugins de forwarding → Circuit Breaker + DLQ + Replay → Intelligence Platform (workers de fraude/preditivo/data-driven/warehouse numa fila secundária). **Insight de processo:** cada sprint jurou não quebrar o comportamento anterior — isso manteve o sistema sempre verde, mas acumulou muitas peças "prontas, não conectadas".

---

## 2. O que FUNCIONOU (boas práticas a preservar conceitualmente)

| Padrão | Por que funcionou | Traduzir para o Zenno? |
|---|---|---|
| **Store-first (gravar Event antes de reenviar)** | Nada se perde se uma integração externa cai; ingestão responde rápido | **Sim, central.** Escrever no Supabase antes de enfileirar na Cloudflare Queue |
| **Idempotência por chave natural** (`@@unique([projectId, eventId])`, `upsert`, `P2002` = replay) | Reenvio não duplica; resiliente a corrida | **Sim.** Drizzle `onConflictDoNothing/Update` + unique constraint |
| **Registries de extensão** (`register/unregister/get/list/clear`) para modelos de atribuição, normalizers, plugins | Adicionar plataforma = novo módulo, sem tocar no core | **Sim.** Registry tipado em `packages/shared` ou `packages/providers` |
| **Pipeline de estágios com `PipelineContext` único** (Validate→Normalize→Enrich→Persist→Emit→Forward→Metrics) | Estágios isolados, cada um muta seu pedaço; saída antecipada limpa | **Sim.** Excelente fit para middleware do Hono |
| **"Negócio nunca chama `fetch` externo direto"** — isolado atrás de interface `Forwarder` | Trocar/adicionar plataforma sem tocar em regra de negócio | **Sim.** `packages/providers` com contrato único |
| **PII cifrada em repouso, hash só no envio** | Reversível quando o operador precisa ver; irreversível quando vai pra fora | **Sim, mas via Supabase Vault/RLS** em vez de AES caseiro em coluna |
| **Dois mecanismos de auth separados** (JWT usuário-humano vs. API key máquina) | Consumidores diferentes, ameaças diferentes, guards diferentes | **Sim.** Supabase Auth (humano) + API key hasheada (ingestão) |
| **Degradação graciosa / fail-open onde a proteção é secundária** (`safeRedis()`, rate limit permite se Redis cai) | Uma proteção secundária fora do ar não derruba o produto inteiro | **Sim, como princípio.** Cada dependência externa decide fail-open vs fail-closed conscientemente |
| **Config validada no boot (Joi) — falha rápido** | Processo não sobe com env var faltando; erro claro no deploy | **Sim.** Zod para validar env em `packages/config` |
| **Append-only para recomputar (Touchpoint)** | Permite recalcular qualquer modelo de atribuição retroativamente | **Sim.** Tabelas de fato append-only + RLS |
| **Correlation ID atravessando HTTP → fila → forwarding** | Uma operação aparece com o mesmo id em todos os logs | **Sim, obrigatório** num mundo distribuído de Workers |

---

## 3. O que NÃO funcionou (dívidas a NÃO herdar)

| Anti-padrão / dívida | Sintoma | Como o Zenno evita |
|---|---|---|
| **Worker BullMQ no mesmo processo da API** | Pico de reenvio compete por CPU com HTTP; não escala worker separado | Cloudflare Queues + consumer Worker isolado — separação nativa |
| **Métricas em memória, por processo** | Reinício zera contadores; não agrega entre réplicas | Sink externo (Workers Analytics Engine / OTLP) desde o dia 1 |
| **"Por minuto" = média cumulativa desde o boot** | Não é taxa instantânea; engana em incidente | Métricas com janela real via sink apropriado |
| **Peças "prontas, não conectadas" por muitas sprints** (`RolesGuard`, `CircuitBreaker`) | Falsa sensação de segurança; código morto latente | Zenno: só construir infra quando houver consumidor real (YAGNI disciplinado) |
| **Cobertura de testes parcial** (só o que a sprint de hardening tocou; Auth/Projects/forwarders legados sem teste) | Dívida de teste permanente arrastada | Quality gate obrigatório desde o bootstrap (Vitest + Playwright no CI) |
| **`EventForward.requestPayload` nunca populado** | Coluna existe, código não grava; debug de falha piora | Modelar só o que é escrito; não deixar colunas fantasma |
| **`removeOnComplete/Fail` não configurado no BullMQ** | Jobs concluídos acumulam no Redis sem limpeza | Cloudflare Queues tem retenção gerenciada; ainda assim, política explícita |
| **Sobrescrita in-place de `EventForward` (sem log de tentativas)** | Histórico de tentativas não é auditável | Se auditoria importa, modelar append-only desde já |
| **Auth sem refresh token, sem verificação de e-mail, sem rate limit em `/auth/*`** | Sessão expira sem aviso; brute-force possível | Supabase Auth entrega refresh, verificação e rate limit prontos |
| **`app.enableShutdownHooks()` incerto** | Graceful shutdown não garantido | Workers não têm esse problema (sem processo de vida longa) |

---

## 4. Escalabilidade

**Liberty:** stateful monolito. Gargalos catalogados: (a) worker no mesmo processo, (b) métricas/rate-limit/dedup presos a uma instância ou ao Redis compartilhado, (c) escala horizontal exige Prometheus + counters distribuídos que ainda não existem. O modelo assume "uma instância grande", não "muitas réplicas efêmeras".

**Recomendação Zenno:**
- Workers já são horizontalmente elásticos por natureza — **abraçar o statelessness**, não lutar contra ele.
- Estado que o Liberty pôs em memória/Redis vai para: **Durable Objects** (contadores/rate-limit fortemente consistentes por chave, ex: por `projectId`), **KV** (config/flags de leitura frequente), **Cloudflare Queues** (async), **Supabase Postgres** (fonte da verdade).
- Conexão Postgres a partir de Workers: usar **pooling/serverless driver** (Supabase pooler / Hyperdrive) — nunca abrir conexão TCP direta por request como o Liberty faz com `pg`.
- Multi-tenant deve escalar **no banco via RLS**, não só por `WHERE workspaceId=` no app (o Liberty depende inteiramente do app filtrar — um bug de query vaza tenant).

---

## 5. Acoplamento

**Pontos bem desacoplados no Liberty (imitar):** forwarders atrás de interface; Domain Events desacoplando observabilidade da regra; registries de plugin; `RedirectModule` reusa `EventsService` (um pipeline, não dois).

**Pontos acoplados demais (evitar):**
- **Service → Prisma direto, sem Repository.** Regra de negócio conhece o ORM. Trocar Prisma→Drizzle no Liberty seria cirurgia em todo service. **Zenno:** isolar acesso a dado em `packages/database` (repositórios/queries), regra de negócio depende de interface, não do Drizzle diretamente.
- **`@Global()` em excesso** (Prisma, Crypto, Redis, Config, Flags, Geo, Plugins todos globais). Conveniente, mas esconde dependências e dificulta teste isolado. **Zenno:** injeção explícita / composição no boundary do Worker; global só para o que é genuinamente cross-cutting.
- **Worker acoplado ao processo HTTP** (já citado). **Zenno:** consumer separado.

---

## 6. Performance

**Acertos:** fila desacopla latência de ingestão do tempo das APIs externas; guardrail de carga medido (~7k eventos/s in-process, p99 sub-ms a 10k). Store-first mantém `POST /events` rápido.

**Dores catalogadas no próprio backlog do Liberty:**
- `CanonicalEvent` reconstruído 2× por evento no pipeline (Validate + Normalize).
- Click IDs escritos 2× (`mergeClickIds` update + `upsertVisitor`).
- SDK: `sentIds` de dedup cresce sem TTL/limite no `localStorage`, reserializado por completo a cada evento.
- Fingerprint calculado no primeiro evento (poderia ser `requestIdleCallback`).

**Recomendação Zenno:**
- Construir o evento canônico **uma vez** e passar via contexto (o Liberty já sabe que deve; nasça certo).
- No Worker, o custo dominante é I/O (Postgres, Queue). Minimizar round-trips por request; usar **batch** (o Liberty já aceita `{events:[]}` até 50 — bom padrão a manter).
- CPU-bound (fingerprint, hashing) é caro em Worker (limite de CPU por request) — mover para o cliente ou para o consumer async quando possível.
- Rate limit ponderado por tamanho do batch (o Liberty conta batch como 1 request — bug conhecido).

---

## 7. Segurança

**Modelo do Liberty (forte para o estágio, honesto sobre gaps):** Helmet; CORS deliberadamente permissivo (autorização real é API key + domain validation + rate limit, não CORS); JWT HS256 com rebusca do usuário no banco a cada request (não confia cego no payload); bcrypt cost 12; AES-256-GCM com auth tag verificado; API key com hash (lookup) + encrypted (reexibição); duas camadas de rate limit (IP + projeto) fail-open; ValidationPipe whitelist + limites de tamanho + `@MaxJsonSize`.

**Gaps que o próprio Liberty documenta:** sem refresh token; sem rate limit em `/auth/*`; `RolesGuard` não conectado; sem 2FA; sem audit log; sem verificação de e-mail; segredos só em `.env`; circuit breaker demorou a conectar.

**Recomendação Zenno (Security by Design + Zero Trust + RLS):**
- **RLS no Supabase é a diferença de categoria.** No Liberty, o isolamento de tenant vive 100% no app (`WHERE workspaceId`). No Zenno, a *política do banco* garante que um tenant nunca leia outro, mesmo com bug de query ou API key trocada. Isso substitui, com muito mais garantia, boa parte do domain-validation manual do Liberty.
- **Supabase Auth** entrega de graça o que o Liberty deixou como dívida: refresh token, verificação de e-mail, rate limit de login, MFA opcional.
- **Segredos:** Supabase Vault / secrets do Workers, nunca `.env` cru em produção. PII sensível: cifrar via KMS/Vault, não AES caseiro em coluna.
- **Audit log** desde o início (Zero Trust exige "quem fez o quê"): o Liberty nunca teve, e virou dívida difícil de adicionar retroativamente.
- **Manter os acertos:** whitelist de input (Zod na borda), hash de PII só no envio, dois mecanismos de auth, fail-open consciente por dependência.

---

## 8. UX (frontend)

**Liberty:** Next.js App Router, Server Components por padrão (fetch no servidor, HTML já populado, sem loading no cliente); Client Components só onde precisa (forms com `useActionState` + Server Actions, gráficos Recharts). Sessão 100% no NextAuth; middleware protege `/dashboard/*`.

**Recomendação Zenno (Next.js 15 + shadcn/ui + TanStack Query + RHF + Zod):**
- Server Components por padrão continua certo. Mas o Zenno adiciona **TanStack Query** — usar para dados client-side interativos/tempo-real (o Liberty não tinha camada de cache client; recarregava via server).
- **shadcn/ui + Tailwind + Framer Motion** elevam o padrão visual acima do dashboard funcional-mas-cru do Liberty.
- **Supabase Realtime** abre UX que o Liberty não tinha (atualização ao vivo de eventos/funil sem polling).
- Forms: **RHF + Zod** compartilhando o *mesmo* schema Zod da borda da API (`packages/shared`) — fonte única de validação client+server. O Liberty tinha `class-validator` no back e validação separada no front.

---

## 9. DevOps

**Liberty:** docker-compose local (Postgres+Redis); deploy manual documentado (`prisma migrate deploy` → `nest build` → `start:prod`); worker no mesmo processo; graceful shutdown incerto; rollback = voltar imagem (sem toggle runtime); `GIT_COMMIT`/`BUILD_DATE` injetados no build e expostos em `/version`.

**Recomendação Zenno (Cloudflare + GitHub Actions):**
- **`wrangler` + Cloudflare** substitui todo o ciclo de container/processo: deploy atômico, rollback nativo (versões do Worker), preview deployments por PR.
- **Sem docker-compose para runtime** — Supabase gerenciado + Workers. Docker só, se necessário, para Supabase local (CLI) em dev.
- Manter o bom hábito do Liberty: **expor build metadata** (`/version` com commit/data) — trivial de reproduzir no Worker.
- Migrations: **Drizzle Kit** (`drizzle-kit generate/migrate`) — mas **na Fase 1 NÃO criar migrations** (escopo do bootstrap), só deixar o pipeline pronto.
- Manter **health/ready** antes de rotear tráfego (conceito válido; adaptar a healthchecks de Worker/Supabase).

---

## 10. CI/CD

**Liberty:** o checklist de deploy pede `test` + `tsc --noEmit` + `lint` + `build` limpos — mas isso é **manual/documental**, não há workflow de GitHub Actions no repositório principal enforçando. Cobertura de teste parcial enfraquece o gate.

**Recomendação Zenno (o bootstrap já resolve isso por design):**
- **GitHub Actions obrigatório desde o commit inicial:** jobs Lint · Typecheck · Test · Build (exatamente o escopo da Fase 1).
- **Quality gate como comando único** (`pnpm lint && pnpm typecheck && pnpm test && pnpm build`) rodando igual local e no CI — o Liberty descreve os 4 comandos mas não os unifica nem os força.
- **Husky + lint-staged** para pegar erro antes do push (o Liberty não tem no repo principal).
- **Turbo/pnpm workspace** para cache de tarefas e build incremental do monorepo (o Liberty é npm sem workspaces — cada app instala e builda isolado).
- Cobertura mínima como parte do gate, para não repetir a dívida de "módulos legados sem teste".

---

## 11. Banco de dados

**Liberty:** Postgres 16 via Prisma 7 (driver adapter `pg`). PKs `cuid()` (evita enumeração sequencial). Modelagem enxuta: `Workspace→User/Project→PlatformCredential/Event→EventForward` + `Visitor/Touchpoint` (append-only). Idempotência por unique natural. PII cifrada em coluna. Migrations aditivas (colunas novas sempre nullable → rollback de código seguro).

**Decisões boas a imitar conceitualmente:** PK não-sequencial; unique natural como alvo de upsert; append-only para recomputo; migrations aditivas/nullable.

**Limitações a superar no Zenno:**
- **Isolamento de tenant só no app.** → **RLS no Supabase** (policies por `workspace_id`, `auth.uid()`). Mudança de categoria de segurança.
- **`User.workspaceId` único (1 user = 1 workspace), sem membership N:N.** → Zenno multi-tenant "by design" deveria nascer com tabela de **membership** (user ↔ workspace N:N com role) desde o schema, mesmo que a UI só use 1:1 no início.
- **Sem audit log / sem histórico de tentativas.** → modelar tabelas append-only de auditoria onde compliance exigir.
- **ORM acoplado à regra.** → Drizzle isolado em `packages/database`.
- **Fase 1: NÃO criar migrations** (só configurar Drizzle + conectar Supabase), conforme escopo aprovado.

---

## 12. IA / Inteligência

**Liberty (Sprints 8.x):** uma **Intelligence Platform** aditiva e *dormant* (flags default `false`) com fila secundária `intelligence-processing` alimentada por um bridge que escuta o `EventPersisted` já existente — **nada roda durante o request HTTP**. Quatro workers: Data-Driven Attribution, Fraud Detection (16 regras determinísticas), Predictive Analytics (somas ponderadas saturantes), Warehouse Sync. **Importante: apesar do nome "IA", tudo é heurística determinística — sem LLM, sem modelo treinado.** Workers só *inserem* resultado em tabelas próprias (append-only); nunca alteram `Event/Visitor/Touchpoint`.

**Lições:**
- **O padrão "IA como consumidor assíncrono de um event bus, fora do caminho crítico" é excelente** e deve ser preservado: inteligência nunca adiciona latência à ingestão.
- **Honestidade de nomenclatura:** o Liberty chama de "IA" o que é heurística. O Zenno é **"AI Native"** de verdade (stack lista OpenAI + Anthropic no `.env`) — então a diferença é real, mas o *padrão de integração* (assíncrono, isolado, flag-gated, append-only) é o que se herda.

**Recomendação Zenno:**
- Modelar a camada AI como **consumidores de Cloudflare Queue** disparados por eventos de domínio, com **feature flags** por capacidade (o Liberty já provou o valor do "dormant por flag").
- Chamadas a OpenAI/Anthropic **nunca no request de ingestão** — sempre async, com timeout, retry e circuit breaker (o Liberty aprendeu isso com forwarders).
- **Fase 1 NÃO implementa nada de IA/Brain** (escopo aprovado) — apenas deixar o wiring de env (`OPENAI_*`, `ANTHROPIC_*`) pronto e seccionado.

---

## 13. Feature Flags, Observabilidade e Resiliência (transversais)

- **Feature Flags:** Liberty = booleans em `.env`, sem plataforma externa; padrão "preparado, não ligado" foi útil mas gerou código latente. **Zenno:** flags em `packages/config` (env + possivelmente KV para toggle runtime), com disciplina de "só o que tem consumidor".
- **Observability First (princípio Zenno):** o Liberty adicionou observabilidade numa sprint de *hardening* (tardia). O Zenno deve nascer com logs estruturados + correlation id + sink de métricas externo desde o bootstrap. **Manter do Liberty:** correlation id atravessando fila; logs JSON; `/health` `/ready` `/version`.
- **Resiliência:** Circuit Breaker + DLQ + Replay do Liberty são maduros conceitualmente — mas foram "preparados e só conectados sprints depois". No Zenno, Cloudflare Queues já dá **retry + DLQ nativos**; usar o nativo em vez de reconstruir BullMQ.

---

## 14. Tabela-mestra de tradução de stack (Liberty → Zenno)

| Preocupação | Liberty (não portar como está) | Zenno (primitiva-alvo) |
|---|---|---|
| Framework HTTP | NestJS (DI, decorators, processo longo) | **Hono** (middleware, edge, stateless) |
| Runtime | Node.js processo longo | **Cloudflare Workers** (efêmero, isolate) |
| ORM | Prisma 7 (`pg` adapter) | **Drizzle** (isolado em `packages/database`) |
| Banco | Postgres self-host (docker) | **Supabase Postgres + RLS + Realtime + Storage** |
| Fila / async | BullMQ + Redis, worker no mesmo processo | **Cloudflare Queues** + consumer Worker separado |
| Rate limit / contadores | Redis (janela fixa) + memória | **Durable Objects** (consistência por chave) |
| Cache / flags de leitura | Redis / `.env` | **KV** + `packages/config` (Zod) |
| Métricas | Em memória, por processo | **Workers Analytics Engine / OTLP externo** |
| Auth usuário | NextAuth beta + JWT caseiro (sem refresh) | **Supabase Auth** (refresh, verify, MFA prontos) |
| Auth máquina (ingestão) | API key SHA-256 + encrypted | API key hasheada (manter padrão) |
| Isolamento de tenant | Só no app (`WHERE workspaceId`) | **RLS no banco** (garantia real) |
| Segredos | `.env` cru | **Supabase Vault / Workers secrets** |
| Validação | class-validator (back) + separado (front) | **Zod compartilhado** client+server (`packages/shared`) |
| Deploy | build container + start:prod manual | **Wrangler + GitHub Actions** (rollback nativo) |
| Migrations | Prisma migrate | **Drizzle Kit** (Fase 1: configurar, não gerar) |
| Monorepo | npm, sem workspaces | **pnpm workspaces (+Turbo)** |

---

## 15. Recomendações priorizadas para a Fase 1 do Zenno (só infraestrutura)

> Rigorosamente dentro do escopo aprovado: **sem módulos de negócio, sem Brain/Marketing/Executive, sem migrations, sem features.**

1. **pnpm monorepo** com `apps/{web,api}` + `packages/{ui,shared,database,security,providers,config,types,utils,testing}`.
2. **Isolar dado desde o dia 1:** `packages/database` (Drizzle + client Supabase) — regra de negócio nunca importa Drizzle direto (corrige o maior acoplamento do Liberty).
3. **`packages/shared` como fonte única de schemas Zod** (validação client+server) — corrige a duplicação de validação do Liberty.
4. **`packages/config`** valida env com Zod no boot (fail-fast, herda o acerto do Joi) e secciona: Frontend · Backend · Workers · Google · OpenAI · Anthropic · Stripe · Mercado Pago · WhatsApp.
5. **Quality gate unificado e forçado no CI** desde o commit inicial: `pnpm lint · typecheck · test · build` + Husky/lint-staged (corrige o gate manual e a cobertura parcial do Liberty).
6. **Observabilidade e correlation id no scaffold** do Worker (Observability First — evita a adição tardia que o Liberty sofreu).
7. **Preparar (não implementar) auth:** wiring do Supabase Auth + placeholder de RLS na camada `packages/security` — sem telas.
8. **Preparar async:** binding de Cloudflare Queue declarado (sem consumidor de negócio) — para nascer com worker separado, nunca no mesmo "processo".
9. **YAGNI disciplinado:** não criar registries/circuit-breakers/flags sem consumidor (a lição mais barata do Liberty: peças "prontas, não conectadas" viram peso morto).

---

## 16. O que explicitamente IGNORAR do Liberty (não vira dependência do Zenno)

- Todo código NestJS, DI e decorators.
- Schema/migrations/client Prisma.
- Redis, BullMQ, ioredis (substituídos por Queues/DO/KV).
- JWT caseiro e NextAuth beta (substituídos por Supabase Auth).
- docker-compose de runtime.
- npm + lockfiles.
- Toda lógica de domínio (tracking, forwarders, conectores, intelligence workers) — **Fase 1 não tem negócio.**
- Os 37 documentos de domínio do Liberty: **referência histórica apenas**, nunca copiados.

---

### Procedência
Documento gerado por análise read-only de: `docs/README.md`, `ARCHITECTURE.md`, `DATABASE.md`, `SECURITY.md`, `PRODUCTION.md`, `DEPLOY.md`, `TODO.md`, e o mapa de `apps/api/src` + manifests. **Liberty Tracker permaneceu 100% intocado.** Nenhum arquivo do repositório foi criado, modificado ou removido nesta análise.
