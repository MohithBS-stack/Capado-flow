import {
  CopadoAIClient
} from "../chunk-7DFG7YWB.js";
import {
  CopadoHxMock
} from "../chunk-IP2ZWBZP.js";

// src/commands/demo.ts
import { Command, Flags } from "@oclif/core";
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
var DemoCommand = class _DemoCommand extends Command {
  static description = "Run an interactive offline demo of copado-flow";
  static examples = ["$ copado-flow demo", "$ copado-flow demo --fast"];
  static flags = {
    fast: Flags.boolean({
      description: "Run demo at 2x speed",
      default: false
    }),
    scenario: Flags.string({
      description: "Demo scenario: deploy, debug, test",
      default: "deploy"
    })
  };
  async run() {
    const { flags } = await this.parse(_DemoCommand);
    const speed = flags.fast ? 0.5 : 1;
    const mock = new CopadoHxMock(speed);
    const agent = new CopadoAIClient();
    this.log("\n" + "\u2550".repeat(60));
    this.log("  \u{1F3AC} copado-flow DEMO MODE");
    this.log("  All operations are simulated \u2014 no real API calls");
    this.log("\u2550".repeat(60) + "\n");
    switch (flags.scenario) {
      case "debug":
        await this.runDebugDemo(mock, agent, speed);
        break;
      case "test":
        await this.runTestDemo(mock, agent, speed);
        break;
      case "deploy":
      default:
        await this.runDeployDemo(mock, agent, speed);
        break;
    }
    this.log("\n" + "\u2550".repeat(60));
    this.log("  \u2705 Demo complete!");
    this.log("  Run 'copado-flow --help' to see all available commands");
    this.log("\u2550".repeat(60) + "\n");
  }
  // ── Full Deploy Demo ──
  async runDeployDemo(mock, agent, speed) {
    this.log('$ copado-flow "I finished the lead scoring feature, ship it to production"\n');
    await sleep(1e3 * speed);
    this.log("\u{1F916} copado-flow: Understood. Here's my plan:");
    this.log("   1. Set context to your current branch's user story");
    this.log("   2. Ask Build Agent what metadata to commit");
    this.log("   3. Commit with generated message");
    this.log("   4. Promote to UAT with validation");
    this.log("   5. Run smoke tests");
    this.log("   6. (HUMAN CHECKPOINT) Ask for PROD approval");
    this.log("   7. Deploy to PROD");
    this.log("   8. Generate release notes");
    this.log("\n   Proceed? [Y/n]: y\n");
    await sleep(1500 * speed);
    this.drawPipeline("\u25CF", "\u25CB", "\u25CB", "Setting context...");
    await sleep(1e3 * speed);
    const story = await mock.story();
    this.log(`
\u{1F4CB} User Story: ${story.id} - ${story.name}`);
    this.log(`   Status: ${story.status}`);
    this.log(`   Components: ${story.components.length} files
`);
    await sleep(500 * speed);
    this.log("\u{1F50D} Consulting Build Agent...");
    await sleep(1e3 * speed);
    const buildAdvice = await agent.ask("build", "What should I commit?");
    this.log(`
\u{1F916} Build Agent says: ${buildAdvice}
`);
    await sleep(500 * speed);
    this.log("\u27F3  Committing metadata...");
    const commitResult = await mock.commit({ message: "feat: lead scoring (US-1234)" });
    this.log(`\u2705 Committed: ${commitResult.message} [${commitResult.filesCommitted.length} files]
`);
    await sleep(500 * speed);
    this.drawPipeline("\u2713", "\u27F3", "\u25CB", "Promoting to UAT...");
    await mock.promote({ env: "UAT", validateOnly: true });
    this.log("\n\u2705 UAT validation passed\n");
    await sleep(500 * speed);
    this.log("\u{1F9EA} Running smoke test suite...\n");
    this.drawTestExecution(speed);
    await mock.test({ suite: "smoke" });
    this.log("\n\u2705 All tests passed (3/3)\n");
    await sleep(500 * speed);
    this.drawPipeline("\u2713", "\u2713", "\u25CB", "AWAITING APPROVAL");
    this.log("\n\u26A0\uFE0F  CHECKPOINT: Ready to deploy to PROD. Confirm? [yes/no]: yes\n");
    await sleep(1e3 * speed);
    this.log("\u{1F680} Deploying to PROD...");
    await mock.deploy({ env: "PROD" });
    this.log("\n\u2705 Deployment complete\n");
    await sleep(500 * speed);
    const notes = await mock.releaseNotes({ userStory: "US-1234" });
    this.log("\u{1F4CB} Release notes generated:");
    this.log("\u2500".repeat(50));
    this.log(`Release: ${notes.userStory} - ${notes.title}`);
    this.log(`Date: ${notes.date}`);
    this.log(`Components: ${notes.components.join(", ")}`);
    this.log(`Tests: ${notes.tests}`);
    this.log("\u2500".repeat(50));
    this.drawPipeline("\u2713", "\u2713", "\u2713", "Complete!");
    this.log("\n\u2728 Flow complete in 4m 32s");
  }
  // ── Debug Demo ──
  async runDebugDemo(mock, agent, speed) {
    this.log('$ copado-flow "why did my deployment fail?"\n');
    await sleep(1e3 * speed);
    this.log("\u{1F916} copado-flow: Let me investigate...\n");
    this.log("\u27F3  Fetching latest job execution status...");
    await sleep(2e3 * speed);
    this.log("\n\u274C Deployment failed\n");
    this.log("\u{1F50D} Analyzing with Release Agent...\n");
    await sleep(1500 * speed);
    const diagnosis = await agent.ask("release", "Why did deployment fail?");
    this.log(`\u{1F916} ${diagnosis}
`);
    this.log("\u{1F4A1} Suggested fix:");
    this.log("   1. Ask Test Agent to generate test class");
    this.log("   2. Commit and re-run deployment");
    this.log("\n   Apply this fix automatically? [Y/n]: y\n");
    await sleep(1e3 * speed);
    this.log("\u27F3  Generating test class...");
    await sleep(2e3 * speed);
    this.log("\u2705 Test class generated: LeadScoringBatchTest.cls");
    this.log("\u27F3  Committing...");
    await sleep(1500 * speed);
    this.log("\u2705 Committed: test: add LeadScoringBatch coverage");
    this.log("\u27F3  Re-deploying...");
    await sleep(2e3 * speed);
    this.log("\u2705 Deployment succeeded! Coverage now at 89%");
    this.log("\n\u2728 Issue resolved automatically in 1m 45s");
  }
  // ── Test Demo ──
  async runTestDemo(mock, agent, speed) {
    this.log('$ copado-flow "write a test for LeadScoring.cls and run it"\n');
    await sleep(1e3 * speed);
    this.log("\u{1F916} copado-flow: I'll generate and run tests for LeadScoring.cls\n");
    this.log("\u27F3  Consulting Test Agent...");
    const testAdvice = await agent.ask("test", "Generate test for LeadScoring.cls");
    this.log(`
\u{1F916} Test Agent: ${testAdvice}
`);
    await sleep(500 * speed);
    this.log("   Run the generated tests? [Y/n]: y\n");
    await sleep(500 * speed);
    this.log("\u{1F9EA} Running generated tests...\n");
    this.drawTestExecution(speed);
    await mock.test({ suite: "generated" });
    this.log("\n\u2705 All tests passed (3/3)");
    this.log("   Coverage: 87%\n");
    this.log("\u2728 Tests generated and executed in 2m 15s");
  }
  // ── UI Helpers ──
  drawPipeline(dev, uat, prod, status) {
    this.log("\u250C\u2500 Pipeline Flow \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2510");
    this.log("\u2502                                                    \u2502");
    this.log(`\u2502  [${dev}] DEV \u2192 [${uat}] UAT \u2192 [${prod}] PROD${" ".repeat(Math.max(0, 20 - prod.length))}\u2502`);
    if (status) {
      this.log(`\u2502${" ".repeat(6)}${status}${" ".repeat(Math.max(0, 47 - status.length))}\u2502`);
    }
    this.log("\u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2518");
  }
  drawTestExecution(speed) {
    this.log("\u250C\u2500 Test Execution \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2510");
    this.log("\u2502  Suite: Smoke Tests                               \u2502");
    this.log("\u2502  Status: \u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588 100%                \u2502");
    this.log("\u2502  [\u2713] Login test                                   \u2502");
    this.log("\u2502  [\u2713] Lead creation                                \u2502");
    this.log("\u2502  [\u2713] Lead scoring calculation                     \u2502");
    this.log("\u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2518");
  }
};
export {
  DemoCommand as default
};
