// ─────────────────────────────────────────────
// copado-flow — Main Entry Point
// ─────────────────────────────────────────────

export { parseIntent } from "./nlp/intent-parser";
export { WorkflowExecutor } from "./engine/workflow";
export { stateMachine } from "./engine/state-machine";
export { ErrorHandler } from "./engine/error-handler";
export { CopadoHxMock } from "./copado-hx/mock";
export { CopadoHx } from "./copado-hx/real";
export { CopadoAIClient } from "./agents/copado-ai";
export { routeToAgent, getRelevantAgents } from "./agents/router";
export { getAgentMemory } from "./agents/memory";
export { getSessionManager } from "./session/manager";
export { getCredentialManager } from "./auth/credentials";
export { eventBus } from "./core/events";
export { loadConfig, saveConfig, initConfig } from "./config";
export { recoveryEngine } from "./recovery";
export { telemetry } from "./telemetry";
export { sanitizeOutput, sanitizeObject } from "./utils/sanitize";
export * from "./types";
