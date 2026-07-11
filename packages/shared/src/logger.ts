/**
 * Canonical structured JSON logging + redaction, shared across the stateless
 * runtimes (apps/api, apps/workers). Runtime-neutral: uses only `console`,
 * available in every target runtime. No singletons — one logger per
 * request/batch, created from an explicit context.
 */
export type Severity = "debug" | "info" | "warn" | "error";

const SENSITIVE = /(pass|token|secret|api[-_]?key|authorization|cookie|credential)/i;

export function redact(input: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (input === null || typeof input !== "object") return input;
  if (seen.has(input)) return "[Circular]";
  seen.add(input);
  if (Array.isArray(input)) return input.map((value) => redact(value, seen));
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    output[key] = SENSITIVE.test(key) ? "[REDACTED]" : redact(value, seen);
  }
  return output;
}

export type LogFields = Record<string, unknown>;

export interface LoggerContext {
  service: string;
  environment: string;
  requestId?: string;
  correlationId?: string;
  messageId?: string;
}

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(context: Partial<LoggerContext> & LogFields): Logger;
}

const ORDER: Record<Severity, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export function createLogger(context: LoggerContext, minLevel: Severity = "info"): Logger {
  function emit(severity: Severity, message: string, fields?: LogFields): void {
    if (ORDER[severity] < ORDER[minLevel]) return;
    const line = {
      timestamp: new Date().toISOString(),
      severity,
      message,
      ...context,
      ...(fields ? (redact(fields) as LogFields) : {}),
    };
    const serialized = JSON.stringify(line);
    if (severity === "error" || severity === "warn") {
      console.error(serialized);
    } else {
      console.log(serialized);
    }
  }

  return {
    debug: (message, fields) => emit("debug", message, fields),
    info: (message, fields) => emit("info", message, fields),
    warn: (message, fields) => emit("warn", message, fields),
    error: (message, fields) => emit("error", message, fields),
    child: (extra) => createLogger({ ...context, ...extra } as LoggerContext, minLevel),
  };
}
