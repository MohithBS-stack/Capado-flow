// ─────────────────────────────────────────────
// copado-flow — Domain: Workflow Service
// ─────────────────────────────────────────────
// High-level workflow orchestration combining
// all domain services.

import { Intent } from "../../types";
import { WorkflowExecutor } from "../../engine/workflow";
import { StoryService } from "../story";
import { DeploymentService } from "../deployment";
import { TestingService } from "../testing";
import { AgentService } from "../agent";
import { eventBus } from "../../core/events";

export class WorkflowService {
  private storyService: StoryService;
  private deploymentService: DeploymentService;
  private testingService: TestingService;
  private agentService: AgentService;
  private commandRunner: any;

  constructor(commandRunner: any) {
    this.commandRunner = commandRunner;
    this.storyService = new StoryService(commandRunner);
    this.deploymentService = new DeploymentService(commandRunner);
    this.testingService = new TestingService(commandRunner);
    this.agentService = new AgentService();
  }

  /**
   * Execute a full workflow from an intent.
   */
  async executeIntent(intent: Intent): Promise<any> {
    const executor = new WorkflowExecutor(intent, this.commandRunner);

    eventBus.emit("WORKFLOW_STARTED", {
      intentType: intent.type,
      steps: intent.steps.length,
    });

    const result = await executor.execute();

    return result;
  }

  /**
   * Full story delivery workflow.
   * commit → UAT → tests → PROD
   */
  async deliverStory(userStoryId?: string): Promise<any> {
    // 1. Get story context
    const story = userStoryId
      ? await this.storyService.getCurrent()
      : await this.storyService.getCurrent();

    // 2. Consult Build Agent
    const buildAdvice = await this.agentService.consultBuildAgent(
      story.components
    );

    // 3. Commit
    const commitResult = await this.commandRunner.commit({
      message: `feat: ${story.name} (${story.id})`,
      userStoryId: story.id,
    });

    // 4. Promote to UAT
    const promoteResult = await this.deploymentService.promote({
      env: "UAT",
      userStoryId: story.id,
      validateOnly: true,
    });

    // 5. Run tests
    const testResult = await this.testingService.runTests({
      suite: "smoke",
    });

    // 6. Deploy to PROD (caller must handle checkpoint)
    const deployResult = await this.deploymentService.deploy({
      env: "PROD",
      userStoryId: story.id,
    });

    // 7. Generate release notes
    const releaseNotes = await this.deploymentService.generateReleaseNotes(
      story.id
    );

    return {
      story,
      commitResult,
      promoteResult,
      testResult,
      deployResult,
      releaseNotes,
    };
  }

  /**
   * Get all domain services for external access.
   */
  getServices() {
    return {
      story: this.storyService,
      deployment: this.deploymentService,
      testing: this.testingService,
      agent: this.agentService,
    };
  }
}
