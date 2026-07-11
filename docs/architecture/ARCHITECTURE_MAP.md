# ARCHITECTURE_MAP — Liberty Tracker (referência visual, read-only)

> **Fase A.** Mapa consolidado da arquitetura *observada* do Liberty Tracker, para servir de referência na reconstrução do Zenno. Diagramas Mermaid destilados da análise. **Referência histórica — não é blueprint de código a copiar.**

## 1. Topologia de deploy (Liberty, atual)

```mermaid
graph TB
    subgraph Client["Cliente do anunciante (browser)"]
        Snippet["tracker.js SDK"]
        WA["Link WhatsApp"]
    end
    subgraph LT["Liberty Tracker (uma instância stateful)"]
        Dash["apps/dashboard — Next.js 16 (SSR)"]
        API["apps/api — NestJS 11 (HTTP + worker no MESMO processo)"]
        PG[("PostgreSQL 16")]
        RD[("Redis 7 — fila + sessão + rate limit + health")]
    end
    subgraph Ext["Plataformas externas"]
        M["Meta CAPI"]; G["GA4 MP"]; GA["Google Ads"]; T2["TikTok/MS/LinkedIn/Pinterest"]
    end
    Snippet -->|POST /events x-api-key| API
    WA -->|GET /r/wa/...| API
    Dash -->|REST + Bearer JWT| API
    API <--> PG
    API <--> RD
    API -->|forwarders assíncronos| M & G & GA & T2
```

**Leitura para o Zenno:** os dois retângulos internos com estado (Postgres, Redis) e o "worker no mesmo processo" são exatamente o que **não** sobrevive ao modelo Workers. Ver `LESSONS_LEARNED §14`.

## 2. Camadas do backend (padrão NestJS observado)

```mermaid
graph LR
    Ctrl["Controllers (rotas, guards, DTOs)"] --> Svc["Services (regra de negócio)"]
    Svc --> ORM["PrismaService (Global) — SEM Repository"]
    Svc --> Cx["Crypto (AES-256-GCM / SHA-256, Global)"]
    Svc -->|enqueue| Q["BullMQ (event-forwarding)"]
    Q --> W["Processor (mesmo processo)"] --> Fwd["Forwarders por plataforma"]
    W --> ORM
```

**Anti-padrão destacado:** `Service → ORM direto` (acoplamento) e `Global` em excesso. Zenno isola dado em `packages/database`.

## 3. Fluxo de ingestão (Event Pipeline)

```mermaid
graph LR
    In["POST /events (único ou {events:[]} ≤50)"] --> V["Validate"]
    V --> N["Normalize"] --> E["Enrich (geo · campaign · attribution)"]
    E --> P["Persist (Event + Visitor/Touchpoint)"]
    P --> DE["EmitDomainEvents"] --> F["Forward (enfileira)"] --> Mx["Metrics"]
    P -.->|P2002 = replay idempotente, encerra cedo| Out["201 accepted"]
    F --> Plat["Meta · GA4 · Google · Tier2"]
```

**Para o Zenno:** este pipeline de estágios com contexto único é um **acerto a preservar** — mapeia direto para middleware do Hono. Ver `ADR LT-11`.

## 4. Fluxo assíncrono de forwarding + resiliência

```mermaid
flowchart LR
    P["Persist"] --> EP["EventPersisted"]
    EP --> FS["ForwardStage → resolveFor(plugins)"]
    FS --> CR["CredentialResolver"]
    CR -->|tem credencial| Q[("BullMQ event-forwarding")]
    CR -->|sem credencial| SK["SKIPPED + métrica"]
    Q --> Proc["Processor + CircuitBreaker(por plataforma)"]
    Proc --> Ext["APIs externas"]
    Proc -->|retry esgotado| DLQ[("DeadLetter")]
    DLQ --> RP["Replay (reenfileira, idempotente)"] --> Q
```

**Para o Zenno:** Circuit Breaker + DLQ + Replay são maduros conceitualmente, mas **Cloudflare Queues já entrega retry + DLQ nativos** — usar o nativo, não reconstruir. Ver `ADR LT-03`.

## 5. Modelo de dados (ERD observado)

```mermaid
erDiagram
    Workspace ||--o{ User : possui
    Workspace ||--o{ Project : possui
    Project ||--o{ PlatformCredential : configura
    Project ||--o{ Event : recebe
    Project ||--o{ Visitor : agrega
    Visitor ||--o{ Touchpoint : "append-only"
    Event ||--o{ EventForward : "tentativas de envio"
```

**Notas-chave:** PKs `cuid()` (não sequencial); idempotência por `unique(projectId,eventId)`; `Touchpoint` append-only (recomputo de atribuição); PII cifrada em coluna; `User.workspaceId` **único (1:1, sem N:N)**; **isolamento de tenant só no app**.
**Para o Zenno:** manter PK não-sequencial, unique natural e append-only; **mover isolamento para RLS**; nascer com **membership N:N**. Ver `ADR LT-05`.

## 6. Autenticação — dois caminhos

```mermaid
graph TD
    R["Requisição"] --> Q{Guard?}
    Q -->|JwtAuthGuard| H["Dashboard / humano — Bearer JWT"]
    Q -->|ProjectApiKeyGuard| Mq["Snippet / máquina — x-api-key SHA-256"]
    H --> U["req.user"]
    Mq --> Pj["req.project"]
```

**Para o Zenno:** manter os dois caminhos, mas **Supabase Auth** no lugar do JWT caseiro. Ver `ADR LT-06/LT-07`.

## 7. Mapa de peças transversais (`@Global()`) e seu destino no Zenno

```mermaid
graph TB
    subgraph Liberty["Transversais Liberty (Global)"]
        C1["Prisma"]; C2["Crypto"]; C3["Redis"]; C4["Config (Joi)"]; C5["Domain Events"]; C6["Feature Flags (.env)"]; C7["Observability (mem)"]; C8["Geolocation"]
    end
    subgraph Zenno["Destino Zenno"]
        Z1["packages/database (Drizzle+Supabase)"]
        Z2["packages/security (Vault/KMS)"]
        Z3["Durable Objects / KV / Queues"]
        Z4["packages/config (Zod)"]
        Z5["Queue consumers / event bus"]
        Z6["packages/config + KV toggles"]
        Z7["Analytics Engine / OTLP externo"]
        Z8["providers (edge geo do CF)"]
    end
    C1 --> Z1; C2 --> Z2; C3 --> Z3; C4 --> Z4; C5 --> Z5; C6 --> Z6; C7 --> Z7; C8 --> Z8
```

Esta é a espinha da §14 do `LESSONS_LEARNED` em forma visual: cada peça transversal do Liberty tem um destino nativo diferente no mundo Cloudflare/Supabase.
