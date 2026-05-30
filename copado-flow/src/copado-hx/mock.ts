// ─────────────────────────────────────────────
// copado-flow — copado-hx Mock Runner
// ─────────────────────────────────────────────
// Simulates all copado-hx commands with realistic
// delays and progressive status updates for demo.

import {
  CommitArgs,
  CommitResult,
  PromoteArgs,
  PromoteResult,
  TestArgs,
  TestResult,
  DeployArgs,
  DeployResult,
  JobStatus,
} from "../types";
import { eventBus } from "../core/events";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CopadoHxMock {
  private speed: number;

  /**
   * @param speed — delay multiplier (0.5 = faster, 2 = slower)
   */
  constructor(speed: number = 1) {
    this.speed = speed;
  }

  /**
   * Mock: Show current user story details.
   */
  async story(args?: any): Promise<any> {
    await sleep(1500 * this.speed);

    return {
      id: args?.id || "US-1234",
      name: "Lead Scoring Feature",
      status: "In Progress",
      environment: "DEV",
      pipeline: "Main Pipeline",
      components: [
        "ApexClass/LeadScoring.cls",
        "ApexClass/LeadScoringTest.cls",
        "CustomObject/Lead.object",
        "Layout/Lead-Lead Layout.layout",
        "ApexTrigger/LeadScoringTrigger.trigger",
        "CustomField/Lead.Score__c.field",
      ],
    };
  }

  /**
   * Mock: Commit metadata changes.
   */
  async commit(args: CommitArgs): Promise<CommitResult> {
    await sleep(3000 * this.speed);

    const result: CommitResult = {
      status: "success",
      commitId: "a1b2c3d4",
      filesCommitted: [
        "ApexClass/LeadScoring.cls",
        "ApexClass/LeadScoringTest.cls",
        "CustomObject/Lead.object",
        "Layout/Lead-Lead Layout.layout",
        "ApexTrigger/LeadScoringTrigger.trigger",
        "CustomField/Lead.Score__c.field",
      ],
      message: args.message || "feat: lead scoring (US-1234)",
    };

    return result;
  }

  /**
   * Mock: Promote to target environment.
   */
  async promote(args: PromoteArgs): Promise<PromoteResult> {
    await sleep(2000 * this.speed);

    eventBus.emit("PROMOTION_STARTED", {
      env: args.env,
      validateOnly: args.validateOnly,
    });

    // Simulate validation/promotion time
    await sleep(5000 * this.speed);

    const result: PromoteResult = {
      status: "success",
      promotionId: "prm-" + Math.random().toString(36).slice(2, 7),
      jobExecutionId: "job-" + Math.random().toString(36).slice(2, 7),
    };

    eventBus.emit("PROMOTION_COMPLETED", {
      env: args.env,
      promotionId: result.promotionId,
    });

    return result;
  }

  /**
   * Mock: Run test suite.
   */
  async test(args: TestArgs): Promise<TestResult> {
    eventBus.emit("TEST_STARTED", {
      suite: args.suite || "smoke",
    });

    const tests = [
      { name: "Login test", duration: 3000 },
      { name: "Lead creation", duration: 4000 },
      { name: "Lead scoring calculation", duration: 5000 },
    ];

    const details: any[] = [];

    for (const t of tests) {
      await sleep(t.duration * this.speed);
      details.push({
        name: t.name,
        status: "passed" as const,
        duration: t.duration,
      });
    }

    const result: TestResult = {
      status: "success",
      totalTests: tests.length,
      passed: tests.length,
      failed: 0,
      coverage: 87,
      details,
    };

    eventBus.emit("TEST_PASSED", {
      suite: args.suite || "smoke",
      total: result.totalTests,
      passed: result.passed,
    });

    return result;
  }

  /**
   * Mock: Deploy to target environment.
   */
  async deploy(args: DeployArgs): Promise<DeployResult> {
    await sleep(3000 * this.speed);

    const result: DeployResult = {
      status: "success",
      deploymentId: "dep-" + Math.random().toString(36).slice(2, 7),
      components: [
        "ApexClass/LeadScoring.cls",
        "CustomObject/Lead.object",
        "ApexTrigger/LeadScoringTrigger.trigger",
      ],
      duration: 28000,
    };

    eventBus.emit("DEPLOY_COMPLETED", {
      env: args.env,
      deploymentId: result.deploymentId,
    });

    return result;
  }

  /**
   * Mock: Check pipeline/job status.
   */
  async status(): Promise<any> {
    await sleep(1500 * this.speed);

    return {
      pipeline: "Main Pipeline",
      environments: {
        DEV: { status: "completed", lastDeploy: "2026-06-14T10:30:00Z" },
        UAT: { status: "in_progress", lastDeploy: "2026-06-15T08:15:00Z" },
        PROD: { status: "pending", lastDeploy: "2026-06-10T14:00:00Z" },
      },
      activeJobs: [],
    };
  }

  /**
   * Mock: Rollback last deployment.
   */
  async rollback(args: any): Promise<any> {
    await sleep(4000 * this.speed);

    return {
      status: "success",
      environment: args?.env || "UAT",
      rolledBackTo: "previous-deployment",
    };
  }

  /**
   * Mock: Generate release notes.
   */
  async releaseNotes(args?: any): Promise<any> {
    await sleep(2000 * this.speed);

    return {
      userStory: args?.userStory || "US-1234",
      title: "Lead Scoring Feature",
      date: new Date().toISOString().split("T")[0],
      components: [
        "LeadScoring.cls",
        "Lead.object",
        "LeadScoringTrigger.trigger",
      ],
      tests: "✓ All smoke tests passed (3/3)",
      environment: "PROD",
    };
  }

  /**
   * Mock: Poll for job completion (generator).
   */
  async *pollJob(jobId: string): AsyncGenerator<JobStatus> {
    const statuses: Array<{ status: JobStatus["status"]; progress: number }> = [
      { status: "queued", progress: 0 },
      { status: "in_progress", progress: 33 },
      { status: "in_progress", progress: 66 },
      { status: "completed", progress: 100 },
    ];

    for (const s of statuses) {
      await sleep(2000 * this.speed);
      yield { status: s.status, progress: s.progress };
    }
  }
}
