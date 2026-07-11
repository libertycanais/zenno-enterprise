/**
 * Application error taxonomy. `expose` controls whether the message may reach
 * the client; internal details are never serialized to responses.
 * (Configuration errors are owned by @zenno/config.)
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
