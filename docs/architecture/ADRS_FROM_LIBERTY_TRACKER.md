# ADRs — Decisões arquiteturais extraídas do Liberty Tracker (para orientar o Zenno)

> **Fase A, read-only.** Cada ADR abaixo captura uma decisão *observada* no Liberty Tracker, avalia se ela funcionou, e registra a **decisão-alvo do Zenno** (que pode confirmar, adaptar ou rejeitar a original). Formato: Contexto → Decisão observada → Consequências → **Decisão Zenno**. Nada é copiado; é conhecimento destilado.
>
> Numeração `LT-xx` = decisão herdada do Liberty; a coluna "Zenno" indica ✅ adotar / 🔁 adaptar / ❌ rejeitar.

| # | Decisão | Zenno |
|---|---|---|
| LT-01 | Store-first (gravar antes de reenviar) | ✅ |
| LT-02 | Idempotência por chave natural (upsert + unique) | ✅ |
| LT-03 | Fila assíncrona entre ingestão e envio externo | 🔁 (Queues) |
| LT-04 | Worker no mesmo processo da API | ❌ |
| LT-05 | Multi-tenant Workspace→Project, isolamento no app | 🔁 (RLS) |
| LT-06 | Dois mecanismos de auth (usuário vs. máquina) | ✅ |
| LT-07 | JWT caseiro sem refresh token | ❌ (Supabase Auth) |
| LT-08 | PII cifrada em repouso, hash só no envio | 🔁 (Vault) |
| LT-09 | Service → ORM direto, sem Repository | ❌ (isolar dado) |
| LT-10 | Registries de extensão (plugins/modelos/normalizers) | ✅ |
| LT-11 | Pipeline de estágios com contexto único | ✅ |
| LT-12 | Métricas em memória por processo | ❌ (sink externo) |
| LT-13 | Feature flags via `.env`, "preparado não ligado" | 🔁 (com YAGNI) |
| LT-14 | Config validada no boot (fail-fast) | ✅ (Zod) |
| LT-15 | CORS permissivo, autorização em outra camada | 🔁 |

---

## ADR LT-01 — Store-first: gravar o evento antes de qualquer envio externo
**Contexto:** integrações externas (Meta/Google/GA4) caem, dão timeout, mudam. Ingestão não pode depender delas.
**Decisão observada:** `POST /events` grava `Event` no Postgres (fonte da verdade) e só então enfileira o reenvio; responde `201` rápido.
**Consequências:** nada se perde; latência de ingestão desacoplada das APIs externas; evento sempre auditável mesmo se todo forwarding falhar.
**Decisão Zenno:** ✅ **Adotar.** Worker Hono grava no Supabase antes de `queue.send()`. Este é o coração do produto — preservar integralmente o *conceito*.

## ADR LT-02 — Idempotência por chave natural
**Contexto:** clientes reenviam o mesmo evento (retry de rede, dedup client/server do Meta Pixel).
**Decisão observada:** `@@unique([projectId, eventId])` + `upsert`; colisão `P2002` sob concorrência é tratada como replay idempotente, não erro.
**Consequências:** reenvio não duplica; seguro sob corrida; `eventId` também vira `event_id` de dedup nas plataformas.
**Decisão Zenno:** ✅ **Adotar** com Drizzle (`onConflictDoNothing`/`onConflictDoUpdate` + unique constraint). Tratar conflito como sucesso idempotente.

## ADR LT-03 — Fila assíncrona entre ingestão e envio
**Contexto:** enviar síncrono no request acopla a resposta ao SLA de terceiros.
**Decisão observada:** BullMQ sobre Redis; 1 job por credencial ativa; retry 5× backoff exponencial; DLQ + replay (sprints depois).
**Consequências:** resiliência boa; **mas** worker no mesmo processo (ver LT-04) e Redis vira dependência stateful.
**Decisão Zenno:** 🔁 **Adaptar** para **Cloudflare Queues** (retry + DLQ nativos) com **consumer Worker separado**. Não reconstruir BullMQ.

## ADR LT-04 — Worker de fila no mesmo processo da API
**Contexto:** simplicidade de deploy (um comando, um processo).
**Decisão observada:** `EventForwardingProcessor` registrado no mesmo `AppModule`; sem deploy separado do worker.
**Consequências:** ❌ pico de reenvio compete por CPU com HTTP; worker não escala independente. O próprio Liberty lista como dívida.
**Decisão Zenno:** ❌ **Rejeitar.** Producer (Worker HTTP) e consumer (Worker de fila) são deploys/bindings separados desde o dia 1. Statelessness do Workers torna isso natural.

## ADR LT-05 — Multi-tenant Workspace→Project com isolamento no app
**Contexto:** SaaS com dezenas de clientes numa instância.
**Decisão observada:** hierarquia `Workspace`(tenant)→`Project`; isolamento garantido por `WHERE workspaceId=` em cada query da aplicação.
**Consequências:** funciona, **mas** a segurança do isolamento vive 100% no código — um bug de query ou API key trocada pode vazar tenant. Além disso `User.workspaceId` é único (1:1), sem membership N:N.
**Decisão Zenno:** 🔁 **Adaptar fortemente.** Manter a hierarquia, mas mover o isolamento para **RLS no Supabase** (policies por `workspace_id`/`auth.uid()`) — garantia no banco, não no app. Modelar **membership N:N** (user↔workspace+role) no schema desde o início.

## ADR LT-06 — Dois mecanismos de autenticação separados
**Contexto:** dois consumidores distintos — dashboard (humano) e snippet/servidor (máquina).
**Decisão observada:** `JwtAuthGuard` (Bearer JWT) para usuário; `ProjectApiKeyGuard` (SHA-256 de `x-api-key`) para ingestão. Guards distintos, aplicados por rota.
**Consequências:** ✅ ameaças e ciclos de vida diferentes tratados separadamente; claro e correto.
**Decisão Zenno:** ✅ **Adotar.** Supabase Auth para humano; API key hasheada (lookup O(1)) para ingestão. Middlewares Hono distintos.

## ADR LT-07 — JWT próprio de longa duração, sem refresh token
**Contexto:** simplicidade inicial de sessão.
**Decisão observada:** JWT HS256 (`JWT_SECRET`), expira em 7d; sem refresh; sem verificação de e-mail; sem rate limit em `/auth/*`. Mitigação: rebusca o usuário no banco a cada request.
**Consequências:** ❌ sessão expira sem aviso; brute-force possível; várias dívidas de auth acumuladas.
**Decisão Zenno:** ❌ **Rejeitar o caseiro.** **Supabase Auth** entrega refresh token, verificação de e-mail, rate limit e MFA prontos. Preservar apenas o bom hábito de "não confiar cego no token" (revalidar contexto no server).

## ADR LT-08 — PII cifrada (reversível) em repouso, hash (irreversível) só no envio
**Contexto:** e-mail/telefone precisam ser exibidos ao operador **e** hasheados para Meta/Google.
**Decisão observada:** `EncryptionService` AES-256-GCM (IV por operação, auth tag verificado) cifra PII na coluna; SHA-256 gerado transiente só ao montar payload externo, nunca persistido.
**Consequências:** ✅ separação correta reversível-vs-irreversível; **mas** chave vem de `.env` cru, sem cofre.
**Decisão Zenno:** 🔁 **Adaptar.** Manter o padrão (cifrar em repouso, hash só no envio), mas usar **Supabase Vault / KMS / Workers secrets** para a chave, não `.env`.

## ADR LT-09 — Service chama o ORM diretamente (sem camada Repository)
**Contexto:** velocidade de desenvolvimento no NestJS.
**Decisão observada:** Services injetam `PrismaService` e fazem queries direto; sem interface de repositório.
**Consequências:** ❌ regra de negócio acoplada ao Prisma; trocar de ORM = cirurgia em todo service; teste de unidade precisa mockar o ORM.
**Decisão Zenno:** ❌ **Rejeitar.** Isolar acesso a dado em `packages/database` (repositórios/queries tipadas). Regra de negócio depende de interface, não do Drizzle. (Justamente o que tornaria a migração Liberty→Zenno dolorosa se fosse migração de código — e não é.)

## ADR LT-10 — Registries de extensão com contrato uniforme
**Contexto:** adicionar plataforma/modelo de atribuição sem tocar no core.
**Decisão observada:** base `Registry<T>`/`MapRegistry<T>` (`register/unregister/get/list/clear`) reutilizada por modelos de atribuição, normalizers e plugins.
**Consequências:** ✅ extensível de verdade; nova plataforma = novo módulo registrado.
**Decisão Zenno:** ✅ **Adotar** em `packages/providers`/`packages/shared`. **Ressalva (ver LT-13):** só registrar o que tem consumidor real.

## ADR LT-11 — Pipeline de estágios com `PipelineContext` único
**Contexto:** ingestão tem muitas etapas (validar, normalizar, enriquecer, persistir, emitir, encaminhar, medir).
**Decisão observada:** estágios independentes em `events/pipeline/`; um contexto trafega e cada estágio muta só seu pedaço; qualquer estágio pode encerrar cedo (`ctx.response`).
**Consequências:** ✅ testável, legível, extensível (MiddlewareRegistry entre estágios).
**Decisão Zenno:** ✅ **Adotar** — encaixa perfeitamente no modelo de **middleware do Hono** com um contexto tipado.

## ADR LT-12 — Métricas em memória, por processo
**Contexto:** observabilidade rápida sem Prometheus no início.
**Decisão observada:** `MetricsService` (contadores + médias em memória); "por minuto" é média cumulativa desde o boot.
**Consequências:** ❌ reinício zera; não agrega entre réplicas; enganoso em incidente. Prometheus veio depois (`/metrics/prometheus`), mas o processo continua stateful.
**Decisão Zenno:** ❌ **Rejeitar.** Em Workers (efêmeros) métrica em memória é impossível de qualquer forma. Usar **Workers Analytics Engine / OTLP externo** desde o bootstrap (Observability First).

## ADR LT-13 — Feature flags via `.env` no padrão "preparado, não ligado"
**Contexto:** kill-switch por plataforma/capacidade; fundação dormant.
**Decisão observada:** flags booleanas em `.env` (default `true`/`false`); muitas capacidades ficaram "prontas mas não conectadas" por sprints.
**Consequências:** 🔁 útil como kill-switch e para código dormant seguro (Intelligence Platform), **mas** gerou peças latentes / código morto.
**Decisão Zenno:** 🔁 **Adaptar com disciplina YAGNI.** Flags em `packages/config` (env + KV para toggle runtime). Só criar a flag quando existir o consumidor que ela liga/desliga.

## ADR LT-14 — Configuração validada no boot (fail-fast)
**Contexto:** deploy quebrado por env var faltando é caro.
**Decisão observada:** `@nestjs/config` + Joi; o processo não sobe se faltar var obrigatória; getters tipados por domínio.
**Consequências:** ✅ erro claro e cedo; config tipada.
**Decisão Zenno:** ✅ **Adotar** com **Zod** em `packages/config`, validando o env no boot do Worker e seccionando por domínio (Frontend/Backend/Workers/Google/OpenAI/Anthropic/Stripe/Mercado Pago/WhatsApp).

## ADR LT-15 — CORS permissivo por design, autorização em outra camada
**Contexto:** o snippet roda em sites de clientes arbitrários; origem fixa bloquearia tráfego legítimo.
**Decisão observada:** CORS reflete qualquer Origin; a autorização real é API key → project → domain validation → rate limit, dentro do handler. `credentials:false` (sem cookies).
**Consequências:** 🔁 correto para ingestão pública, **mas** exige que o operador entenda que CORS não é o gate — risco de leitura errada.
**Decisão Zenno:** 🔁 **Adaptar.** Ingestão pública: mesma lógica (autorização no handler, não no CORS). Dashboard/admin: CORS restrito à origem conhecida. Documentar explicitamente a distinção para não repetir a confusão.

---

### Meta-lição (ADR de processo)
O Liberty cresceu por **sprints aditivas que juraram nunca quebrar o comportamento anterior**. Isso manteve o sistema sempre verde e evolutível — um acerto real de processo — **mas** o efeito colateral foi acumular peças "prontas, não conectadas" (LT-13) e arrastar dívida de teste. **Decisão Zenno:** manter a disciplina de compatibilidade aditiva, mas casá-la com **YAGNI** (não construir infra sem consumidor) e **quality gate forçado** (não deixar dívida de teste acumular).
