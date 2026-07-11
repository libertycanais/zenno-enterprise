import type { AppConfig, Env } from "../config/env";
import type { Logger } from "../observability/logger";

export interface Variables {
  requestId: string;
  correlationId: string;
  config: AppConfig;
  log: Logger;
}

export interface AppEnv {
  Bindings: Env;
  Variables: Variables;
}
