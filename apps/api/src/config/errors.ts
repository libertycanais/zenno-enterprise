/**
 * Application error taxonomy. `expose` controls whether the message may reach
 * the client; internal details are never serialized to responses.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly expose: boolean;

  constructor(message: string, statusCode = 500, expose = false) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.expose = expose;
  }
}

export class ConfigError extends AppError {
  readonly details: unknown;

  constructor(message: string, details: unknown) {
    super(message, 500, false);
    this.name = "ConfigError";
    this.details = details;
  }
}
