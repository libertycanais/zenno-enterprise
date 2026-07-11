/** Raised when a tenant context is missing or malformed. Fails closed. */
export class TenantContextError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantContextError";
  }
}

export type TenantSource = "http" | "queue" | "system";

/**
 * Request-scoped tenant context. There is no global/default/singleton tenant —
 * every tenant-isolated operation receives an explicit, validated context.
 */
export interface TenantContext {
  workspaceId: string;
  requestId: string;
  actorId?: string;
  source: TenantSource;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates a tenant context before it may enter a tenant-isolated operation.
 * An empty or malformed workspaceId is rejected — never silently defaulted.
 */
export function validateTenantContext(context: TenantContext): TenantContext {
  const workspaceId = context.workspaceId;
  if (typeof workspaceId !== "string" || workspaceId.trim() === "") {
    throw new TenantContextError("Tenant context requires a non-empty workspaceId");
  }
  if (!UUID_RE.test(workspaceId)) {
    throw new TenantContextError("Tenant context workspaceId must be a valid UUID");
  }
  if (typeof context.requestId !== "string" || context.requestId.trim() === "") {
    throw new TenantContextError("Tenant context requires a requestId");
  }
  return context;
}
