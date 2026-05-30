// ─────────────────────────────────────────────
// copado-flow — Intent Parser (NLP Layer)
// ─────────────────────────────────────────────
// Translates natural language → structured Intent
// using Claude Sonnet 4 with function-calling.
// Falls back to regex patterns when API unavailable.

import { Intent, IntentType, Session } from "../types";
import { Anthropic } from "@anthropic-ai/sdk";
import {
  SYSTEM_PROMPT,
  INTENT_TOOL_DEFINITION,
  buildUserPrompt,
  FALLBACK_PATTERNS,
} from "./prompts";
import { eventBus } from "../core/events";

let anthropicClient: any = null;

/**
 * Lazily initialize the Anthropic client.
 * Returns null if API key is not set.
 */
function getClient(): any {
  if (anthropicClient !== undefined && anthropicClient !== null) {
    return anthropicClient;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    anthropicClient = null;
    return null;
  }

  try {
    anthropicClient = new Anthropic({ apiKey });
    return anthropicClient;
  } catch {
    anthropicClient = null;
    return null;
  }
}

/**
 * Build a context string from the current session.
 */
function getSessionContext(session?: Session): string {
  if (!session) return "No active session.";

  const parts: string[] = [];
  if (session.userStoryId) parts.push(`Active user story: ${session.userStoryId}`);
  if (session.currentEnv) parts.push(`Current environment: ${session.currentEnv}`);
  if (session.pipelineId) parts.push(`Pipeline: ${session.pipelineId}`);
  if (session.lastCommand) parts.push(`Last command: ${session.lastCommand}`);

  return parts.length > 0 ? parts.join("\n") : "No active session.";
}

/**
 * Parse a natural language input into a structured Intent.
 *
 * Uses Claude Sonnet 4 function-calling when available,
 * falls back to regex-based pattern matching otherwise.
 */
export async function parseIntent(
  input: string,
  session?: Session
): Promise<Intent> {
  const client = getClient();

  if (client) {
    try {
      return await parseWithClaude(client, input, session);
    } catch (error: any) {
      console.warn(
        `⚠️  Claude API unavailable (${error.message}), using fallback parser`
      );
      return parseWithFallback(input);
    }
  }

  return parseWithFallback(input);
}

/**
 * Parse intent using Claude Sonnet 4 with function-calling.
 */
async function parseWithClaude(
  client: any,
  input: string,
  session?: Session
): Promise<Intent> {
  const contextStr = getSessionContext(session);

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    tools: [INTENT_TOOL_DEFINITION],
    tool_choice: { type: "tool", name: "classify_intent" },
    messages: [
      {
        role: "user",
        content: buildUserPrompt(input, contextStr),
      },
    ],
  });

  // Extract tool use from response
  const toolUse = response.content.find(
    (c: any) => c.type === "tool_use" && c.name === "classify_intent"
  );

  if (!toolUse) {
    throw new Error("Claude did not return a classify_intent tool call");
  }

  const parsed = toolUse.input;

  const intent: Intent = {
    type: parsed.intent_type as IntentType,
    entities: parsed.entities || {},
    steps: (parsed.steps || []).map((s: any, i: number) => ({
      id: s.id || `step-${i}`,
      command: s.command,
      args: s.args,
      description: s.description,
      estimatedTime: s.estimatedTime,
      status: "pending" as const,
    })),
    checkpoints: (parsed.checkpoints || []).map((c: any) => ({
      after_step: c.after_step,
      message: c.message,
      type: c.type || "confirmation",
    })),
    confidence: parsed.confidence || 0.9,
    rawInput: input,
  };

  eventBus.emit("AI_RESPONSE", {
    parser: "claude",
    intentType: intent.type,
    stepCount: intent.steps.length,
    confidence: intent.confidence,
  });

  return intent;
}

/**
 * Fallback: parse intent using regex pattern matching.
 * Used when Claude API is unavailable.
 */
export function parseWithFallback(input: string): Intent {
  for (const { pattern, intentType, stepTemplate } of FALLBACK_PATTERNS) {
    const matches = input.match(pattern);
    if (matches) {
      const steps = stepTemplate(matches);

      // Auto-add checkpoint before PROD deployment
      const checkpoints: any[] = [];
      const prodStepIdx = steps.findIndex(
        (s: any) =>
          s.command.includes("deploy") &&
          s.args?.env?.toUpperCase() === "PROD"
      );
      if (prodStepIdx >= 0) {
        checkpoints.push({
          after_step: prodStepIdx - 1,
          message: "Ready to deploy to PROD. This is a production deployment. Confirm?",
          type: "approval",
        });
      }

      const intent: Intent = {
        type: intentType as IntentType,
        entities: {
          target_env: matches[1]?.toUpperCase?.() || undefined,
          user_story: "current",
        },
        steps: steps.map((s: any) => ({ ...s, status: "pending" })),
        checkpoints,
        confidence: 0.7,
        rawInput: input,
      };

      eventBus.emit("AI_RESPONSE", {
        parser: "fallback",
        intentType: intent.type,
        stepCount: intent.steps.length,
        confidence: intent.confidence,
      });

      return intent;
    }
  }

  // Unknown intent — return a status check as safe default
  return {
    type: "STATUS_CHECK",
    entities: {},
    steps: [
      {
        id: "s1",
        command: "copado-hx status",
        description: "Check pipeline status",
        estimatedTime: 3,
        status: "pending",
      },
    ],
    checkpoints: [],
    confidence: 0.3,
    rawInput: input,
  };
}
