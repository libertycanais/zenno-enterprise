// Intentionally minimal (Build Less): only utilities genuinely reused across
// runtimes are extracted here. Currently: a runtime-neutral UUID check used by
// @zenno/security. Do not grow this into a speculative helper library.
export { isUuid } from "./uuid";
