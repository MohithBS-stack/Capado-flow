// ─────────────────────────────────────────────
// copado-flow — Domain: Testing Service
// ─────────────────────────────────────────────
// Business logic for test generation and execution.

import { TestArgs, TestResult } from "../../types";
import { eventBus } from "../../core/events";
import { getAgentMemory } from "../../agents/memory";
import { CopadoAIClient } from "../../agents/copado-ai";

export class TestingService {
  private commandRunner: any;
  private agentClient: CopadoAIClient;

  constructor(commandRunner: any, agentClient?: CopadoAIClient) {
    this.commandRunner = commandRunner;
    this.agentClient = agentClient || new CopadoAIClient();
  }

  /**
   * Run a test suite.
   */
  async runTests(args: TestArgs): Promise<TestResult> {
    eventBus.emit("TEST_STARTED", {
      suite: args.suite,
      classes: args.classes,
    });

    const result = await this.commandRunner.test(args);

    const memory = getAgentMemory();
    memory.addTestResult({
      suite: args.suite || "default",
      status: result.status,
      passed: result.passed,
      failed: result.failed,
      coverage: result.coverage,
    });

    if (result.status === "success") {
      eventBus.emit("TEST_PASSED", {
        suite: args.suite,
        passed: result.passed,
        total: result.totalTests,
        coverage: result.coverage,
      });
    } else {
      eventBus.emit("TEST_FAILED", {
        suite: args.suite,
        failed: result.failed,
        total: result.totalTests,
      });
    }

    return result;
  }

  /**
   * Generate tests for a specific class using the Test Agent.
   */
  async generateTests(className: string): Promise<string> {
    const response = await this.agentClient.ask(
      "test",
      `Generate a comprehensive CRT QWord test script for ${className}. Cover positive, negative, bulk, and edge cases.`
    );

    const memory = getAgentMemory();
    memory.addNote("test", `Generated tests for ${className}`, response);

    return response;
  }

  /**
   * Get test coverage advice from the Test Agent.
   */
  async getCoverageAdvice(): Promise<string> {
    return this.agentClient.ask(
      "test",
      "Analyze current test coverage and suggest improvements."
    );
  }

  /**
   * Get test history from agent memory.
   */
  getHistory(limit = 10): any[] {
    const memory = getAgentMemory();
    return memory.getTestHistory(limit);
  }
}
