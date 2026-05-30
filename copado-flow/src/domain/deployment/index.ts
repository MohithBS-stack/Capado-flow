// ─────────────────────────────────────────────
// copado-flow — Domain: Deployment Service
// ─────────────────────────────────────────────
// Business logic for deployments and promotions.

import { DeployArgs, DeployResult, PromoteArgs, PromoteResult, ReleaseNote } from "../../types";
import { eventBus } from "../../core/events";
import { getAgentMemory } from "../../agents/memory";

export class DeploymentService {
  private commandRunner: any;

  constructor(commandRunner: any) {
    this.commandRunner = commandRunner;
  }

  /**
   * Promote to a target environment with optional validation.
   */
  async promote(args: PromoteArgs): Promise<PromoteResult> {
    eventBus.emit("PROMOTION_STARTED", { env: args.env });

    const result = await this.commandRunner.promote(args);

    const memory = getAgentMemory();
    memory.addDeployment({
      env: args.env,
      status: result.status,
      components: [],
      userStory: args.userStoryId || "current",
    });

    eventBus.emit("PROMOTION_COMPLETED", {
      env: args.env,
      status: result.status,
    });

    return result;
  }

  /**
   * Deploy to a target environment.
   * Requires explicit approval for PROD.
   */
  async deploy(args: DeployArgs): Promise<DeployResult> {
    const result = await this.commandRunner.deploy(args);

    const memory = getAgentMemory();
    memory.addDeployment({
      env: args.env,
      status: result.status,
      components: result.components,
      userStory: args.userStoryId || "current",
      duration: result.duration,
    });

    eventBus.emit("DEPLOY_COMPLETED", {
      env: args.env,
      status: result.status,
      deploymentId: result.deploymentId,
    });

    return result;
  }

  /**
   * Rollback the last deployment on an environment.
   */
  async rollback(env: string): Promise<any> {
    const result = await this.commandRunner.rollback({ env });

    eventBus.emit("DEPLOY_COMPLETED", {
      env,
      status: "rollback",
    });

    return result;
  }

  /**
   * Generate release notes.
   */
  async generateReleaseNotes(userStory?: string): Promise<ReleaseNote> {
    if (typeof this.commandRunner.releaseNotes === "function") {
      const data = await this.commandRunner.releaseNotes({ userStory });
      return {
        userStory: data.userStory || userStory || "Unknown",
        date: data.date || new Date().toISOString().split("T")[0],
        components: data.components || [],
        testResults: data.tests || "Not available",
        environment: data.environment || "PROD",
        commitId: data.commitId,
      };
    }

    return {
      userStory: userStory || "Unknown",
      date: new Date().toISOString().split("T")[0],
      components: [],
      testResults: "Not available",
      environment: "PROD",
    };
  }

  /**
   * Get deployment history from agent memory.
   */
  getHistory(limit = 10): any[] {
    const memory = getAgentMemory();
    return memory.getDeploymentHistory(limit);
  }
}
