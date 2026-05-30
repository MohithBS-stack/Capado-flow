// ─────────────────────────────────────────────
// copado-flow — Domain: Agent Service
// ─────────────────────────────────────────────
// High-level agent orchestration and routing.

import { AgentType, AgentResponse, Intent } from "../../types";
import { CopadoAIClient } from "../../agents/copado-ai";
import { routeToAgent, getRelevantAgents, getAgentDescription } from "../../agents/router";
import { getAgentMemory } from "../../agents/memory";
import { eventBus } from "../../core/events";

export class AgentService {
  private client: CopadoAIClient;

  constructor(apiKey?: string) {
    this.client = new CopadoAIClient(apiKey);
  }

  /**
   * Consult the appropriate agent for an intent.
   */
  async consultForIntent(intent: Intent): Promise<AgentResponse> {
    const agent = routeToAgent(intent);
    const prompt = this.buildPromptForIntent(intent);

    const startTime = Date.now();
    const message = await this.client.ask(agent, prompt);
    const duration = Date.now() - startTime;

    // Record in memory
    const memory = getAgentMemory();
    memory.addNote(agent, message, intent.rawInput);

    eventBus.emit("AI_RESPONSE", {
      agent,
      duration,
      intentType: intent.type,
    });

    return {
      agent,
      message,
      confidence: 0.8,
    };
  }

  /**
   * Consult the Build Agent for commit advice.
   */
  async consultBuildAgent(components: string[]): Promise<string> {
    return this.client.ask(
      "build",
      `I'm about to commit these components: ${components.join(", ")}. What should I include?`
    );
  }

  /**
   * Consult the Release Agent for error diagnosis.
   */
  async diagnoseError(error: string): Promise<string> {
    return this.client.ask(
      "release",
      `Analyze this deployment error and suggest fixes: ${error}`
    );
  }

  /**
   * Consult the Plan Agent for conflict detection.
   */
  async checkConflicts(userStoryId: string): Promise<string> {
    return this.client.ask(
      "plan",
      `Check for conflicts with user story ${userStoryId}`
    );
  }

  /**
   * Ask a specific agent a free-form question.
   */
  async ask(agent: AgentType, question: string): Promise<string> {
    return this.client.ask(agent, question);
  }

  /**
   * Stream a response from an agent.
   */
  async *askStream(agent: AgentType, question: string): AsyncGenerator<string> {
    yield* this.client.askStream(agent, question);
  }

  /**
   * Build a context-aware prompt for an intent.
   */
  private buildPromptForIntent(intent: Intent): string {
    const parts: string[] = [];

    parts.push(`User request: ${intent.rawInput || intent.type}`);
    parts.push(`Intent type: ${intent.type}`);

    if (intent.entities.target_env) {
      parts.push(`Target environment: ${intent.entities.target_env}`);
    }

    if (intent.entities.user_story) {
      parts.push(`User story: ${intent.entities.user_story}`);
    }

    parts.push(`Steps planned: ${intent.steps.length}`);
    parts.push("");
    parts.push("Provide actionable advice for this operation.");

    return parts.join("\n");
  }

  /**
   * List all available agents with descriptions.
   */
  listAgents(): Array<{ type: AgentType; description: string }> {
    const agents: AgentType[] = ["build", "test", "release", "plan", "operate"];
    return agents.map((a) => ({
      type: a,
      description: getAgentDescription(a),
    }));
  }
}
