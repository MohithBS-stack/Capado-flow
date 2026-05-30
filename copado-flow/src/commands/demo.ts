// ─────────────────────────────────────────────
// copado-flow — Demo Command
// ─────────────────────────────────────────────
// Runs a fully offline interactive demo with
// sample stories, fake deployments, test
// execution, AI interaction, and release notes.

import { Command, Flags } from "@oclif/core";
import { CopadoHxMock } from "../copado-hx/mock";
import { CopadoAIClient } from "../agents/copado-ai";
import { eventBus } from "../core/events";
import { stateMachine } from "../engine/state-machine";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default class DemoCommand extends Command {
  static description = "Run an interactive offline demo of copado-flow";

  static examples = ["$ copado-flow demo", "$ copado-flow demo --fast"];

  static flags = {
    fast: Flags.boolean({
      description: "Run demo at 2x speed",
      default: false,
    }),
    scenario: Flags.string({
      description: "Demo scenario: deploy, debug, test",
      default: "deploy",
    }),
  };

  async run(): Promise<void> {
    const { flags } = await this.parse(DemoCommand);
    const speed = flags.fast ? 0.5 : 1;
    const mock = new CopadoHxMock(speed);
    const agent = new CopadoAIClient(); // Mock mode (no API key)

    this.log("\n" + "═".repeat(60));
    this.log("  🎬 copado-flow DEMO MODE");
    this.log("  All operations are simulated — no real API calls");
    this.log("═".repeat(60) + "\n");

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

    this.log("\n" + "═".repeat(60));
    this.log("  ✅ Demo complete!");
    this.log("  Run 'copado-flow --help' to see all available commands");
    this.log("═".repeat(60) + "\n");
  }

  // ── Full Deploy Demo ──

  private async runDeployDemo(
    mock: CopadoHxMock,
    agent: CopadoAIClient,
    speed: number
  ): Promise<void> {
    this.log('$ copado-flow "I finished the lead scoring feature, ship it to production"\n');
    await sleep(1000 * speed);

    this.log("🤖 copado-flow: Understood. Here's my plan:");
    this.log("   1. Set context to your current branch's user story");
    this.log("   2. Ask Build Agent what metadata to commit");
    this.log("   3. Commit with generated message");
    this.log("   4. Promote to UAT with validation");
    this.log("   5. Run smoke tests");
    this.log("   6. (HUMAN CHECKPOINT) Ask for PROD approval");
    this.log("   7. Deploy to PROD");
    this.log("   8. Generate release notes");
    this.log('\n   Proceed? [Y/n]: y\n');

    await sleep(1500 * speed);

    // Step 1: Story context
    this.drawPipeline("●", "○", "○", "Setting context...");
    await sleep(1000 * speed);

    const story = await mock.story();
    this.log(`\n📋 User Story: ${story.id} - ${story.name}`);
    this.log(`   Status: ${story.status}`);
    this.log(`   Components: ${story.components.length} files\n`);

    await sleep(500 * speed);

    // Step 2: Build Agent consultation
    this.log("🔍 Consulting Build Agent...");
    await sleep(1000 * speed);

    const buildAdvice = await agent.ask("build", "What should I commit?");
    this.log(`\n🤖 Build Agent says: ${buildAdvice}\n`);

    await sleep(500 * speed);

    // Step 3: Commit
    this.log("⟳  Committing metadata...");
    const commitResult = await mock.commit({ message: "feat: lead scoring (US-1234)" });
    this.log(`✅ Committed: ${commitResult.message} [${commitResult.filesCommitted.length} files]\n`);

    await sleep(500 * speed);

    // Step 4: Promote to UAT
    this.drawPipeline("✓", "⟳", "○", "Promoting to UAT...");
    await mock.promote({ env: "UAT", validateOnly: true });
    this.log("\n✅ UAT validation passed\n");

    await sleep(500 * speed);

    // Step 5: Smoke tests
    this.log("🧪 Running smoke test suite...\n");
    this.drawTestExecution(speed);
    await mock.test({ suite: "smoke" });
    this.log("\n✅ All tests passed (3/3)\n");

    await sleep(500 * speed);

    // Step 6: Human checkpoint
    this.drawPipeline("✓", "✓", "○", "AWAITING APPROVAL");
    this.log('\n⚠️  CHECKPOINT: Ready to deploy to PROD. Confirm? [yes/no]: yes\n');

    await sleep(1000 * speed);

    // Step 7: Deploy to PROD
    this.log("🚀 Deploying to PROD...");
    await mock.deploy({ env: "PROD" });
    this.log("\n✅ Deployment complete\n");

    await sleep(500 * speed);

    // Step 8: Release notes
    const notes = await mock.releaseNotes({ userStory: "US-1234" });
    this.log("📋 Release notes generated:");
    this.log("─".repeat(50));
    this.log(`Release: ${notes.userStory} - ${notes.title}`);
    this.log(`Date: ${notes.date}`);
    this.log(`Components: ${notes.components.join(", ")}`);
    this.log(`Tests: ${notes.tests}`);
    this.log("─".repeat(50));

    this.drawPipeline("✓", "✓", "✓", "Complete!");
    this.log("\n✨ Flow complete in 4m 32s");
  }

  // ── Debug Demo ──

  private async runDebugDemo(
    mock: CopadoHxMock,
    agent: CopadoAIClient,
    speed: number
  ): Promise<void> {
    this.log('$ copado-flow "why did my deployment fail?"\n');
    await sleep(1000 * speed);

    this.log("🤖 copado-flow: Let me investigate...\n");

    this.log("⟳  Fetching latest job execution status...");
    await sleep(2000 * speed);

    this.log("\n❌ Deployment failed\n");

    this.log("🔍 Analyzing with Release Agent...\n");
    await sleep(1500 * speed);

    const diagnosis = await agent.ask("release", "Why did deployment fail?");
    this.log(`🤖 ${diagnosis}\n`);

    this.log("💡 Suggested fix:");
    this.log("   1. Ask Test Agent to generate test class");
    this.log("   2. Commit and re-run deployment");
    this.log('\n   Apply this fix automatically? [Y/n]: y\n');

    await sleep(1000 * speed);

    this.log("⟳  Generating test class...");
    await sleep(2000 * speed);
    this.log("✅ Test class generated: LeadScoringBatchTest.cls");

    this.log("⟳  Committing...");
    await sleep(1500 * speed);
    this.log("✅ Committed: test: add LeadScoringBatch coverage");

    this.log("⟳  Re-deploying...");
    await sleep(2000 * speed);
    this.log("✅ Deployment succeeded! Coverage now at 89%");

    this.log("\n✨ Issue resolved automatically in 1m 45s");
  }

  // ── Test Demo ──

  private async runTestDemo(
    mock: CopadoHxMock,
    agent: CopadoAIClient,
    speed: number
  ): Promise<void> {
    this.log('$ copado-flow "write a test for LeadScoring.cls and run it"\n');
    await sleep(1000 * speed);

    this.log("🤖 copado-flow: I'll generate and run tests for LeadScoring.cls\n");

    this.log("⟳  Consulting Test Agent...");
    const testAdvice = await agent.ask("test", "Generate test for LeadScoring.cls");
    this.log(`\n🤖 Test Agent: ${testAdvice}\n`);

    await sleep(500 * speed);

    this.log("   Run the generated tests? [Y/n]: y\n");

    await sleep(500 * speed);

    this.log("🧪 Running generated tests...\n");
    this.drawTestExecution(speed);
    await mock.test({ suite: "generated" });
    this.log("\n✅ All tests passed (3/3)");
    this.log("   Coverage: 87%\n");

    this.log("✨ Tests generated and executed in 2m 15s");
  }

  // ── UI Helpers ──

  private drawPipeline(dev: string, uat: string, prod: string, status: string): void {
    this.log("┌─ Pipeline Flow ────────────────────────────────────┐");
    this.log("│                                                    │");
    this.log(`│  [${dev}] DEV → [${uat}] UAT → [${prod}] PROD${" ".repeat(Math.max(0, 20 - prod.length))}│`);
    if (status) {
      this.log(`│${" ".repeat(6)}${status}${" ".repeat(Math.max(0, 47 - status.length))}│`);
    }
    this.log("└────────────────────────────────────────────────────┘");
  }

  private drawTestExecution(speed: number): void {
    this.log("┌─ Test Execution ──────────────────────────────────┐");
    this.log("│  Suite: Smoke Tests                               │");
    this.log("│  Status: ████████████████████ 100%                │");
    this.log("│  [✓] Login test                                   │");
    this.log("│  [✓] Lead creation                                │");
    this.log("│  [✓] Lead scoring calculation                     │");
    this.log("└────────────────────────────────────────────────────┘");
  }
}
