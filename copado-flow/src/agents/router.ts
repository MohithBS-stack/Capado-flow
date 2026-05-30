// ─────────────────────────────────────────────
// copado-flow — Agent Router
// ─────────────────────────────────────────────
// Routes intents to the appropriate Copado agent.

import { Intent, IntentType, AgentType } from "../types";

const INTENT_AGENT_MAP: Record<string, AgentType> = {
  DEPLOY_WORKFLOW: "release",
  DEBUG: "release",
  TEST: "test",
  CODE_GEN: "build",
  STORY_MANAGEMENT: "plan",
  STATUS_CHECK: "release",
  CONTEXT_MANAGEMENT: "operate",
};

/**
 * Route an intent to the appropriate Copado agent.
 * Checks for explicit agent references in the input first.
 */
export function routeToAgent(intent: Intent): AgentType {
  // Check if user explicitly mentioned an agent
  if (intent.entities.agent) {
    const explicit = intent.entities.agent.toLowerCase();
    if (isValidAgent(explicit)) {
      return explicit as AgentType;
    }
  }

  // Check raw input for explicit agent references
  if (intent.rawInput) {
    const input = intent.rawInput.toLowerCase();
    if (input.includes("build agent")) return "build";
    if (input.includes("test agent")) return "test";
    if (input.includes("release agent")) return "release";
    if (input.includes("plan agent")) return "plan";
    if (input.includes("operate agent")) return "operate";
  }

  // Default mapping from intent type
  return INTENT_AGENT_MAP[intent.type] || "release";
}

/**
 * Get all agents relevant to an intent.
 * Some workflows may consult multiple agents.
 */
export function getRelevantAgents(intent: Intent): AgentType[] {
  const primary = routeToAgent(intent);
  const agents: Set<AgentType> = new Set([primary]);

  // Deploy workflows may need build + test + release agents
  if (intent.type === "DEPLOY_WORKFLOW") {
    agents.add("build");
    agents.add("test");
    agents.add("release");
  }

  // Debug may need release + build agents
  if (intent.type === "DEBUG") {
    agents.add("release");
    agents.add("build");
  }

  return Array.from(agents);
}

/**
 * Validate an agent type string.
 */
function isValidAgent(agent: string): boolean {
  return ["build", "test", "release", "plan", "operate"].includes(agent);
}

/**
 * Get human-readable description of an agent.
 */
export function getAgentDescription(agent: AgentType): string {
  const descriptions: Record<AgentType, string> = {
    build: "Build Agent — Code generation, metadata analysis",
    test: "Test Agent — Test script generation, coverage advice",
    release: "Release Agent — Deployment orchestration, error diagnosis",
    plan: "Plan Agent — Story refinement, conflict detection",
    operate: "Operate Agent — Documentation, change management",
  };

  return descriptions[agent];
}
