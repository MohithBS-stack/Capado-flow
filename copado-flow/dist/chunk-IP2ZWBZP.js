// src/core/events.ts
import EventEmitter from "eventemitter3";
var EventBus = class {
  emitter;
  history = [];
  maxHistory = 500;
  constructor() {
    this.emitter = new EventEmitter();
  }
  /**
   * Emit an event to all registered listeners.
   */
  emit(type, payload = {}, source) {
    const event = {
      type,
      payload,
      timestamp: Date.now(),
      source
    };
    this.history.push(event);
    if (this.history.length > this.maxHistory) {
      this.history = this.history.slice(-this.maxHistory);
    }
    this.emitter.emit(type, event);
    this.emitter.emit("*", event);
  }
  /**
   * Subscribe to a specific event type.
   */
  on(type, handler) {
    this.emitter.on(type, handler);
    return () => this.emitter.off(type, handler);
  }
  /**
   * Subscribe to an event type, but only fire once.
   */
  once(type, handler) {
    this.emitter.once(type, handler);
  }
  /**
   * Remove a specific handler for an event type.
   */
  off(type, handler) {
    this.emitter.off(type, handler);
  }
  /**
   * Wait for a specific event to fire. Returns a promise.
   */
  waitFor(type, timeoutMs = 3e4) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.emitter.off(type, handler);
        reject(new Error(`Timeout waiting for event: ${type}`));
      }, timeoutMs);
      const handler = (event) => {
        clearTimeout(timer);
        resolve(event);
      };
      this.emitter.once(type, handler);
    });
  }
  /**
   * Get event history, optionally filtered by type.
   */
  getHistory(type) {
    if (type) {
      return this.history.filter((e) => e.type === type);
    }
    return [...this.history];
  }
  /**
   * Clear all event history.
   */
  clearHistory() {
    this.history = [];
  }
  /**
   * Remove all listeners.
   */
  removeAllListeners() {
    this.emitter.removeAllListeners();
  }
};
var eventBus = new EventBus();

// src/copado-hx/mock.ts
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
var CopadoHxMock = class {
  speed;
  /**
   * @param speed — delay multiplier (0.5 = faster, 2 = slower)
   */
  constructor(speed = 1) {
    this.speed = speed;
  }
  /**
   * Mock: Show current user story details.
   */
  async story(args) {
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
        "CustomField/Lead.Score__c.field"
      ]
    };
  }
  /**
   * Mock: Commit metadata changes.
   */
  async commit(args) {
    await sleep(3e3 * this.speed);
    const result = {
      status: "success",
      commitId: "a1b2c3d4",
      filesCommitted: [
        "ApexClass/LeadScoring.cls",
        "ApexClass/LeadScoringTest.cls",
        "CustomObject/Lead.object",
        "Layout/Lead-Lead Layout.layout",
        "ApexTrigger/LeadScoringTrigger.trigger",
        "CustomField/Lead.Score__c.field"
      ],
      message: args.message || "feat: lead scoring (US-1234)"
    };
    return result;
  }
  /**
   * Mock: Promote to target environment.
   */
  async promote(args) {
    await sleep(2e3 * this.speed);
    eventBus.emit("PROMOTION_STARTED", {
      env: args.env,
      validateOnly: args.validateOnly
    });
    await sleep(5e3 * this.speed);
    const result = {
      status: "success",
      promotionId: "prm-" + Math.random().toString(36).slice(2, 7),
      jobExecutionId: "job-" + Math.random().toString(36).slice(2, 7)
    };
    eventBus.emit("PROMOTION_COMPLETED", {
      env: args.env,
      promotionId: result.promotionId
    });
    return result;
  }
  /**
   * Mock: Run test suite.
   */
  async test(args) {
    eventBus.emit("TEST_STARTED", {
      suite: args.suite || "smoke"
    });
    const tests = [
      { name: "Login test", duration: 3e3 },
      { name: "Lead creation", duration: 4e3 },
      { name: "Lead scoring calculation", duration: 5e3 }
    ];
    const details = [];
    for (const t of tests) {
      await sleep(t.duration * this.speed);
      details.push({
        name: t.name,
        status: "passed",
        duration: t.duration
      });
    }
    const result = {
      status: "success",
      totalTests: tests.length,
      passed: tests.length,
      failed: 0,
      coverage: 87,
      details
    };
    eventBus.emit("TEST_PASSED", {
      suite: args.suite || "smoke",
      total: result.totalTests,
      passed: result.passed
    });
    return result;
  }
  /**
   * Mock: Deploy to target environment.
   */
  async deploy(args) {
    await sleep(3e3 * this.speed);
    const result = {
      status: "success",
      deploymentId: "dep-" + Math.random().toString(36).slice(2, 7),
      components: [
        "ApexClass/LeadScoring.cls",
        "CustomObject/Lead.object",
        "ApexTrigger/LeadScoringTrigger.trigger"
      ],
      duration: 28e3
    };
    eventBus.emit("DEPLOY_COMPLETED", {
      env: args.env,
      deploymentId: result.deploymentId
    });
    return result;
  }
  /**
   * Mock: Check pipeline/job status.
   */
  async status() {
    await sleep(1500 * this.speed);
    return {
      pipeline: "Main Pipeline",
      environments: {
        DEV: { status: "completed", lastDeploy: "2026-06-14T10:30:00Z" },
        UAT: { status: "in_progress", lastDeploy: "2026-06-15T08:15:00Z" },
        PROD: { status: "pending", lastDeploy: "2026-06-10T14:00:00Z" }
      },
      activeJobs: []
    };
  }
  /**
   * Mock: Rollback last deployment.
   */
  async rollback(args) {
    await sleep(4e3 * this.speed);
    return {
      status: "success",
      environment: args?.env || "UAT",
      rolledBackTo: "previous-deployment"
    };
  }
  /**
   * Mock: Generate release notes.
   */
  async releaseNotes(args) {
    await sleep(2e3 * this.speed);
    return {
      userStory: args?.userStory || "US-1234",
      title: "Lead Scoring Feature",
      date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      components: [
        "LeadScoring.cls",
        "Lead.object",
        "LeadScoringTrigger.trigger"
      ],
      tests: "\u2713 All smoke tests passed (3/3)",
      environment: "PROD"
    };
  }
  /**
   * Mock: Poll for job completion (generator).
   */
  async *pollJob(jobId) {
    const statuses = [
      { status: "queued", progress: 0 },
      { status: "in_progress", progress: 33 },
      { status: "in_progress", progress: 66 },
      { status: "completed", progress: 100 }
    ];
    for (const s of statuses) {
      await sleep(2e3 * this.speed);
      yield { status: s.status, progress: s.progress };
    }
  }
};

export {
  eventBus,
  CopadoHxMock
};
