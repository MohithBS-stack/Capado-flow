import {
  CopadoAIClient
} from "./chunk-7DFG7YWB.js";
import {
  AgentError,
  AuthenticationError,
  CopadoHx,
  WorkflowAborted,
  WorkflowError,
  WorkflowExecutor,
  initConfig,
  loadConfig,
  parseIntent,
  recoveryEngine,
  sanitizeObject,
  sanitizeOutput,
  saveConfig,
  stateMachine,
  telemetry
} from "./chunk-7MCNME3M.js";
import {
  getAgentMemory,
  getSessionManager
} from "./chunk-7DSIVAWR.js";
import {
  CopadoHxMock,
  eventBus
} from "./chunk-IP2ZWBZP.js";
import {
  getCredentialManager
} from "./chunk-S3UM5ES3.js";

// src/engine/error-handler.ts
import readline from "readline";
var ErrorHandler = class {
  agentClient;
  constructor(agentClient) {
    this.agentClient = agentClient;
  }
  /**
   * Handle a step failure. Diagnoses the error and suggests fixes.
   */
  async handle(step, result) {
    eventBus.emit("ERROR_DETECTED", {
      step: step.description,
      error: result.error,
      command: step.command
    });
    const diagnosis = await this.diagnose(step, result);
    this.displayDiagnosis(diagnosis, step);
    const action = await this.askErrorAction(diagnosis);
    return { action, diagnosis };
  }
  /**
   * Diagnose a step failure.
   * Consults Release Agent if available, otherwise uses heuristics.
   */
  async diagnose(step, result) {
    const error = result.error || "Unknown error";
    if (this.agentClient) {
      try {
        const agentResponse = await this.agentClient.ask(
          "release",
          `Analyze this deployment error:
Command: ${step.command}
Error: ${error}

Provide root cause and suggested fixes.`
        );
        return {
          rootCause: agentResponse,
          suggestedFixes: this.extractFixes(agentResponse),
          canAutoFix: false,
          agent: "release",
          severity: this.classifySeverity(error)
        };
      } catch {
      }
    }
    return this.heuristicDiagnosis(step, error);
  }
  /**
   * Heuristic-based error diagnosis.
   */
  heuristicDiagnosis(step, error) {
    const errorLower = error.toLowerCase();
    if (errorLower.includes("coverage") || errorLower.includes("75%")) {
      return {
        rootCause: "Apex test coverage below 75%",
        suggestedFixes: [
          "Generate additional test classes for uncovered Apex classes",
          "Run full test suite to recalculate coverage",
          "Check for classes excluded from coverage calculation"
        ],
        canAutoFix: true,
        agent: "test",
        severity: "high"
      };
    }
    if (errorLower.includes("conflict") || errorLower.includes("merge")) {
      return {
        rootCause: "Merge conflict detected in metadata",
        suggestedFixes: [
          "Pull latest changes from target environment",
          "Resolve conflicts manually in your IDE",
          "Use copado-hx resolve to auto-merge non-conflicting changes"
        ],
        canAutoFix: false,
        severity: "high"
      };
    }
    if (errorLower.includes("timeout") || errorLower.includes("timed out")) {
      return {
        rootCause: "Operation timed out \u2014 likely a large metadata deployment",
        suggestedFixes: [
          "Retry the operation (transient failure)",
          "Split deployment into smaller batches",
          "Check Copado platform status"
        ],
        canAutoFix: true,
        severity: "medium"
      };
    }
    if (errorLower.includes("auth") || errorLower.includes("unauthorized") || errorLower.includes("401")) {
      return {
        rootCause: "Authentication failure \u2014 token may be expired",
        suggestedFixes: [
          "Run 'copado-flow auth login' to re-authenticate",
          "Check if API token has been revoked",
          "Verify org permissions"
        ],
        canAutoFix: false,
        severity: "critical"
      };
    }
    if (errorLower.includes("validation") || errorLower.includes("compile")) {
      return {
        rootCause: "Validation/compilation error in deployed metadata",
        suggestedFixes: [
          "Review the error log for specific file/line references",
          "Run local validation before promoting",
          "Ask Build Agent to review the failing components"
        ],
        canAutoFix: false,
        agent: "build",
        severity: "high"
      };
    }
    return {
      rootCause: `Step failed: ${error}`,
      suggestedFixes: [
        "Retry the operation",
        "Check Copado platform status",
        "Review the logs for more details"
      ],
      canAutoFix: true,
      severity: "medium"
    };
  }
  /**
   * Display the error diagnosis to the user.
   */
  displayDiagnosis(diagnosis, step) {
    console.log(`
\u274C Step failed: ${step.description}`);
    console.log(`
\u{1F50D} Root cause: ${diagnosis.rootCause}`);
    if (diagnosis.agent) {
      console.log(`   (Diagnosed by ${diagnosis.agent} agent)`);
    }
    console.log(`
\u{1F4A1} Suggested fixes:`);
    diagnosis.suggestedFixes.forEach((fix, i) => {
      console.log(`   ${i + 1}. ${fix}`);
    });
    if (diagnosis.canAutoFix) {
      console.log(`
   \u26A1 Auto-fix available for this error`);
    }
  }
  /**
   * Ask the user what action to take after an error.
   */
  askErrorAction(diagnosis) {
    return new Promise((resolve) => {
      const options = ["retry", "skip", "abort"];
      if (diagnosis.canAutoFix) options.unshift("fix");
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      rl.question(
        `
   Action? [${options.join("/")}]: `,
        (answer) => {
          rl.close();
          const normalized = answer.toLowerCase().trim();
          if (options.includes(normalized)) {
            resolve(normalized);
          } else {
            resolve("abort");
          }
        }
      );
    });
  }
  /**
   * Extract fix suggestions from an agent response.
   */
  extractFixes(agentResponse) {
    const lines = agentResponse.split("\n");
    const fixes = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.match(/^\d+[\.\)]\s+/) || trimmed.startsWith("- ") || trimmed.startsWith("\u2022 ")) {
        fixes.push(trimmed.replace(/^\d+[\.\)]\s+/, "").replace(/^[-•]\s+/, ""));
      }
    }
    return fixes.length > 0 ? fixes : [agentResponse];
  }
  /**
   * Classify error severity based on error content.
   */
  classifySeverity(error) {
    const e = error.toLowerCase();
    if (e.includes("auth") || e.includes("security") || e.includes("credential")) return "critical";
    if (e.includes("compile") || e.includes("coverage") || e.includes("conflict")) return "high";
    if (e.includes("timeout") || e.includes("network")) return "medium";
    return "low";
  }
};

// src/agents/router.ts
var INTENT_AGENT_MAP = {
  DEPLOY_WORKFLOW: "release",
  DEBUG: "release",
  TEST: "test",
  CODE_GEN: "build",
  STORY_MANAGEMENT: "plan",
  STATUS_CHECK: "release",
  CONTEXT_MANAGEMENT: "operate"
};
function routeToAgent(intent) {
  if (intent.entities.agent) {
    const explicit = intent.entities.agent.toLowerCase();
    if (isValidAgent(explicit)) {
      return explicit;
    }
  }
  if (intent.rawInput) {
    const input = intent.rawInput.toLowerCase();
    if (input.includes("build agent")) return "build";
    if (input.includes("test agent")) return "test";
    if (input.includes("release agent")) return "release";
    if (input.includes("plan agent")) return "plan";
    if (input.includes("operate agent")) return "operate";
  }
  return INTENT_AGENT_MAP[intent.type] || "release";
}
function getRelevantAgents(intent) {
  const primary = routeToAgent(intent);
  const agents = /* @__PURE__ */ new Set([primary]);
  if (intent.type === "DEPLOY_WORKFLOW") {
    agents.add("build");
    agents.add("test");
    agents.add("release");
  }
  if (intent.type === "DEBUG") {
    agents.add("release");
    agents.add("build");
  }
  return Array.from(agents);
}
function isValidAgent(agent) {
  return ["build", "test", "release", "plan", "operate"].includes(agent);
}
export {
  AgentError,
  AuthenticationError,
  CopadoAIClient,
  CopadoHx,
  CopadoHxMock,
  ErrorHandler,
  WorkflowAborted,
  WorkflowError,
  WorkflowExecutor,
  eventBus,
  getAgentMemory,
  getCredentialManager,
  getRelevantAgents,
  getSessionManager,
  initConfig,
  loadConfig,
  parseIntent,
  recoveryEngine,
  routeToAgent,
  sanitizeObject,
  sanitizeOutput,
  saveConfig,
  stateMachine,
  telemetry
};
