import type { AppConfig, Env } from "../config/env";
import type { Logger } from "@zenno/shared";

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
