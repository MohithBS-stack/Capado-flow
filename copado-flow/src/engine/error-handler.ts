// ─────────────────────────────────────────────
// copado-flow — Error Handler
// ─────────────────────────────────────────────
// Diagnoses workflow failures, consults AI agents,
// suggests fixes, and supports auto-apply.

import { WorkflowStep, StepResult, AgentType } from "../types";
import { eventBus } from "../core/events";
import readline from "readline";

export interface ErrorDiagnosis {
  rootCause: string;
  suggestedFixes: string[];
  canAutoFix: boolean;
  agent?: AgentType;
  severity: "low" | "medium" | "high" | "critical";
}

export class ErrorHandler {
  private agentClient: any;

  constructor(agentClient?: any) {
    this.agentClient = agentClient;
  }

  /**
   * Handle a step failure. Diagnoses the error and suggests fixes.
   */
  async handle(
    step: WorkflowStep,
    result: StepResult
  ): Promise<{ action: "retry" | "skip" | "abort" | "fix"; diagnosis: ErrorDiagnosis }> {
    eventBus.emit("ERROR_DETECTED", {
      step: step.description,
      error: result.error,
      command: step.command,
    });

    // Diagnose the error
    const diagnosis = await this.diagnose(step, result);

    // Display diagnosis
    this.displayDiagnosis(diagnosis, step);

    // Ask user what to do
    const action = await this.askErrorAction(diagnosis);

    return { action, diagnosis };
  }

  /**
   * Diagnose a step failure.
   * Consults Release Agent if available, otherwise uses heuristics.
   */
  private async diagnose(
    step: WorkflowStep,
    result: StepResult
  ): Promise<ErrorDiagnosis> {
    const error = result.error || "Unknown error";

    // Try to consult the Release Agent
    if (this.agentClient) {
      try {
        const agentResponse = await this.agentClient.ask(
          "release",
          `Analyze this deployment error:\nCommand: ${step.command}\nError: ${error}\n\nProvide root cause and suggested fixes.`
        );

        return {
          rootCause: agentResponse,
          suggestedFixes: this.extractFixes(agentResponse),
          canAutoFix: false,
          agent: "release",
          severity: this.classifySeverity(error),
        };
      } catch {
        // Fall through to heuristic diagnosis
      }
    }

    // Heuristic diagnosis based on error patterns
    return this.heuristicDiagnosis(step, error);
  }

  /**
   * Heuristic-based error diagnosis.
   */
  private heuristicDiagnosis(step: WorkflowStep, error: string): ErrorDiagnosis {
    const errorLower = error.toLowerCase();

    if (errorLower.includes("coverage") || errorLower.includes("75%")) {
      return {
        rootCause: "Apex test coverage below 75%",
        suggestedFixes: [
          "Generate additional test classes for uncovered Apex classes",
          "Run full test suite to recalculate coverage",
          "Check for classes excluded from coverage calculation",
        ],
        canAutoFix: true,
        agent: "test",
        severity: "high",
      };
    }

    if (errorLower.includes("conflict") || errorLower.includes("merge")) {
      return {
        rootCause: "Merge conflict detected in metadata",
        suggestedFixes: [
          "Pull latest changes from target environment",
          "Resolve conflicts manually in your IDE",
          "Use copado-hx resolve to auto-merge non-conflicting changes",
        ],
        canAutoFix: false,
        severity: "high",
      };
    }

    if (errorLower.includes("timeout") || errorLower.includes("timed out")) {
      return {
        rootCause: "Operation timed out — likely a large metadata deployment",
        suggestedFixes: [
          "Retry the operation (transient failure)",
          "Split deployment into smaller batches",
          "Check Copado platform status",
        ],
        canAutoFix: true,
        severity: "medium",
      };
    }

    if (errorLower.includes("auth") || errorLower.includes("unauthorized") || errorLower.includes("401")) {
      return {
        rootCause: "Authentication failure — token may be expired",
        suggestedFixes: [
          "Run 'copado-flow auth login' to re-authenticate",
          "Check if API token has been revoked",
          "Verify org permissions",
        ],
        canAutoFix: false,
        severity: "critical",
      };
    }

    if (errorLower.includes("validation") || errorLower.includes("compile")) {
      return {
        rootCause: "Validation/compilation error in deployed metadata",
        suggestedFixes: [
          "Review the error log for specific file/line references",
          "Run local validation before promoting",
          "Ask Build Agent to review the failing components",
        ],
        canAutoFix: false,
        agent: "build",
        severity: "high",
      };
    }

    // Generic fallback
    return {
      rootCause: `Step failed: ${error}`,
      suggestedFixes: [
        "Retry the operation",
        "Check Copado platform status",
        "Review the logs for more details",
      ],
      canAutoFix: true,
      severity: "medium",
    };
  }

  /**
   * Display the error diagnosis to the user.
   */
  private displayDiagnosis(diagnosis: ErrorDiagnosis, step: WorkflowStep): void {
    console.log(`\n❌ Step failed: ${step.description}`);
    console.log(`\n🔍 Root cause: ${diagnosis.rootCause}`);

    if (diagnosis.agent) {
      console.log(`   (Diagnosed by ${diagnosis.agent} agent)`);
    }

    console.log(`\n💡 Suggested fixes:`);
    diagnosis.suggestedFixes.forEach((fix, i) => {
      console.log(`   ${i + 1}. ${fix}`);
    });

    if (diagnosis.canAutoFix) {
      console.log(`\n   ⚡ Auto-fix available for this error`);
    }
  }

  /**
   * Ask the user what action to take after an error.
   */
  private askErrorAction(
    diagnosis: ErrorDiagnosis
  ): Promise<"retry" | "skip" | "abort" | "fix"> {
    return new Promise((resolve) => {
      const options = ["retry", "skip", "abort"];
      if (diagnosis.canAutoFix) options.unshift("fix");

      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      rl.question(
        `\n   Action? [${options.join("/")}]: `,
        (answer) => {
          rl.close();
          const normalized = answer.toLowerCase().trim();
          if (options.includes(normalized as any)) {
            resolve(normalized as any);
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
  private extractFixes(agentResponse: string): string[] {
    const lines = agentResponse.split("\n");
    const fixes: string[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (
        trimmed.match(/^\d+[\.\)]\s+/) ||
        trimmed.startsWith("- ") ||
        trimmed.startsWith("• ")
      ) {
        fixes.push(trimmed.replace(/^\d+[\.\)]\s+/, "").replace(/^[-•]\s+/, ""));
      }
    }

    return fixes.length > 0 ? fixes : [agentResponse];
  }

  /**
   * Classify error severity based on error content.
   */
  private classifySeverity(error: string): "low" | "medium" | "high" | "critical" {
    const e = error.toLowerCase();
    if (e.includes("auth") || e.includes("security") || e.includes("credential")) return "critical";
    if (e.includes("compile") || e.includes("coverage") || e.includes("conflict")) return "high";
    if (e.includes("timeout") || e.includes("network")) return "medium";
    return "low";
  }
}
