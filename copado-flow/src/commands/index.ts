// ─────────────────────────────────────────────
// copado-flow — Main CLI Command
// ─────────────────────────────────────────────
// Accepts natural language input, parses intent,
// generates plan, asks approval, executes workflow.

import { Command, Args, Flags } from "@oclif/core";
import { parseIntent } from "../nlp/intent-parser";
import { WorkflowExecutor } from "../engine/workflow";
import { CopadoHxMock } from "../copado-hx/mock";
import { CopadoHx } from "../copado-hx/real";
import { CopadoAIClient } from "../agents/copado-ai";
import { routeToAgent } from "../agents/router";
import { getSessionManager } from "../session/manager";
import { getAgentMemory } from "../agents/memory";
import { getCredentialManager } from "../auth/credentials";
import { telemetry } from "../telemetry";
import { eventBus } from "../core/events";
import { loadConfig } from "../config";
import readline from "readline";

export default class MainCommand extends Command {
  static description = "AI-powered conversational CLI for Copado DevOps";

  static examples = [
    '$ copado-flow "ship my feature to UAT"',
    '$ copado-flow "why did my deployment fail?"',
    '$ copado-flow "write tests for LeadScoring.cls and run them"',
    '$ copado-flow "what\'s the status of US-1234?"',
  ];

  static args = {
    input: Args.string({
      description: "Natural language instruction",
      required: false,
    }),
  };

  static flags = {
    json: Flags.boolean({
      description: "Output raw JSON result",
      default: false,
    }),
    mock: Flags.boolean({
      description: "Force mock mode (no real API calls)",
      default: false,
    }),
    verbose: Flags.boolean({
      char: "v",
      description: "Verbose output",
      default: false,
    }),
    yes: Flags.boolean({
      char: "y",
      description: "Auto-approve all checkpoints (dangerous!)",
      default: false,
    }),
  };

  async run(): Promise<void> {
    const { args, flags } = await this.parse(MainCommand);
    const config = loadConfig();
    const session = getSessionManager();
    const memory = getAgentMemory();
    const credentials = getCredentialManager();

    // If no input, show welcome message
    if (!args.input) {
      this.showWelcome();
      return;
    }

    const input = args.input;
    const trackEnd = telemetry.trackTimed("command_execution");

    try {
      // Record command
      session.addCommand(input);

      // Step 1: Parse intent
      this.log("\n🤖 copado-flow: Analyzing your request...\n");
      const intent = await parseIntent(input, session.get());

      if (flags.verbose) {
        this.log(`   Intent: ${intent.type} (confidence: ${(intent.confidence || 0) * 100}%)`);
        this.log(`   Steps: ${intent.steps.length}`);
        this.log(`   Checkpoints: ${intent.checkpoints.length}\n`);
      }

      // Step 2: Show execution plan
      this.log("🤖 copado-flow: Here's my plan:");
      intent.steps.forEach((step, i) => {
        const time = step.estimatedTime
          ? ` (~${step.estimatedTime}s)`
          : "";
        this.log(`   ${i + 1}. ${step.description}${time}`);
      });

      if (intent.checkpoints.length > 0) {
        this.log("");
        intent.checkpoints.forEach((cp) => {
          this.log(`   ⚠️  Checkpoint after step ${cp.after_step + 1}: ${cp.message}`);
        });
      }

      // Step 3: Ask for approval (unless --yes flag)
      if (!flags.yes) {
        const approved = await this.askApproval("\n   Proceed?");
        if (!approved) {
          this.log("\n❌ Aborted.");
          return;
        }
      }

      this.log(""); // spacer

      // Step 4: Set up command runner
      let commandRunner: any;
      if (flags.mock || config.demo?.enabled) {
        commandRunner = new CopadoHxMock(config.demo?.speed || 1);
      } else {
        const realRunner = new CopadoHx();
        const available = await realRunner.isAvailable();
        commandRunner = available ? realRunner : new CopadoHxMock();

        if (!available) {
          this.log("⚠️  copado-hx not found, using mock mode\n");
        }
      }

      // Step 5: Execute workflow
      const executor = new WorkflowExecutor(intent, commandRunner);

      // Listen for events and display progress
      const unsubJobStart = eventBus.on("JOB_STARTED", (e) => {
        this.log(`⟳  Step ${e.payload.stepIndex + 1}: ${e.payload.step}`);
      });

      const unsubJobDone = eventBus.on("JOB_COMPLETED", (e) => {
        if (e.payload.status === "success") {
          this.log(`✅ Step ${e.payload.stepIndex + 1} completed (${Math.round(e.payload.duration / 1000)}s)`);
        }
      });

      const result = await executor.execute();

      // Cleanup listeners
      unsubJobStart();
      unsubJobDone();

      // Step 6: Show results
      const duration = result.duration;
      const mins = Math.floor(duration / 60000);
      const secs = Math.floor((duration % 60000) / 1000);
      const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

      this.log(`\n✨ Flow complete in ${timeStr}`);

      // Update memory
      memory.addCommand(input, intent.type, true);

      // Track telemetry
      telemetry.trackWorkflow(
        executor.getWorkflowId(),
        intent.type,
        intent.steps.length,
        true,
        duration
      );

      // JSON output
      if (flags.json) {
        this.log(JSON.stringify(result, null, 2));
      }
    } catch (error: any) {
      memory.addCommand(input, "UNKNOWN", false);
      telemetry.trackError(error.message, input);
      this.error(`\n❌ ${error.message}`);
    } finally {
      trackEnd();
      telemetry.flush();
    }
  }

  private showWelcome(): void {
    this.log(`
🤖 copado-flow — Natural Language DevOps

Usage: copado-flow "<what you want to do>"

Examples:
  copado-flow "ship my feature to UAT"
  copado-flow "why did my deployment fail?"
  copado-flow "write tests for LeadScoring.cls"
  copado-flow "what's the status of US-1234?"

Commands:
  copado-flow context        Show current session
  copado-flow context clear  Reset session
  copado-flow auth login     Configure credentials
  copado-flow demo           Run interactive demo
  copado-flow --help         Show all commands

No commands to memorize. Just tell it what you want.
    `);
  }

  private askApproval(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      rl.question(`${message} [Y/n]: `, (answer) => {
        rl.close();
        resolve(
          answer.trim() === "" ||
          answer.toLowerCase() === "y" ||
          answer.toLowerCase() === "yes"
        );
      });
    });
  }
}
