import {
  CopadoHx,
  WorkflowExecutor,
  loadConfig,
  parseIntent,
  telemetry
} from "../chunk-7MCNME3M.js";
import {
  getAgentMemory,
  getSessionManager
} from "../chunk-7DSIVAWR.js";
import {
  CopadoHxMock,
  eventBus
} from "../chunk-IP2ZWBZP.js";
import {
  getCredentialManager
} from "../chunk-S3UM5ES3.js";

// src/commands/index.ts
import { Command, Args, Flags } from "@oclif/core";
import readline from "readline";
var MainCommand = class _MainCommand extends Command {
  static description = "AI-powered conversational CLI for Copado DevOps";
  static examples = [
    '$ copado-flow "ship my feature to UAT"',
    '$ copado-flow "why did my deployment fail?"',
    '$ copado-flow "write tests for LeadScoring.cls and run them"',
    `$ copado-flow "what's the status of US-1234?"`
  ];
  static args = {
    input: Args.string({
      description: "Natural language instruction",
      required: false
    })
  };
  static flags = {
    json: Flags.boolean({
      description: "Output raw JSON result",
      default: false
    }),
    mock: Flags.boolean({
      description: "Force mock mode (no real API calls)",
      default: false
    }),
    verbose: Flags.boolean({
      char: "v",
      description: "Verbose output",
      default: false
    }),
    yes: Flags.boolean({
      char: "y",
      description: "Auto-approve all checkpoints (dangerous!)",
      default: false
    })
  };
  async run() {
    const { args, flags } = await this.parse(_MainCommand);
    const config = loadConfig();
    const session = getSessionManager();
    const memory = getAgentMemory();
    const credentials = getCredentialManager();
    if (!args.input) {
      this.showWelcome();
      return;
    }
    const input = args.input;
    const trackEnd = telemetry.trackTimed("command_execution");
    try {
      session.addCommand(input);
      this.log("\n\u{1F916} copado-flow: Analyzing your request...\n");
      const intent = await parseIntent(input, session.get());
      if (flags.verbose) {
        this.log(`   Intent: ${intent.type} (confidence: ${(intent.confidence || 0) * 100}%)`);
        this.log(`   Steps: ${intent.steps.length}`);
        this.log(`   Checkpoints: ${intent.checkpoints.length}
`);
      }
      this.log("\u{1F916} copado-flow: Here's my plan:");
      intent.steps.forEach((step, i) => {
        const time = step.estimatedTime ? ` (~${step.estimatedTime}s)` : "";
        this.log(`   ${i + 1}. ${step.description}${time}`);
      });
      if (intent.checkpoints.length > 0) {
        this.log("");
        intent.checkpoints.forEach((cp) => {
          this.log(`   \u26A0\uFE0F  Checkpoint after step ${cp.after_step + 1}: ${cp.message}`);
        });
      }
      if (!flags.yes) {
        const approved = await this.askApproval("\n   Proceed?");
        if (!approved) {
          this.log("\n\u274C Aborted.");
          return;
        }
      }
      this.log("");
      let commandRunner;
      if (flags.mock || config.demo?.enabled) {
        commandRunner = new CopadoHxMock(config.demo?.speed || 1);
      } else {
        const realRunner = new CopadoHx();
        const available = await realRunner.isAvailable();
        commandRunner = available ? realRunner : new CopadoHxMock();
        if (!available) {
          this.log("\u26A0\uFE0F  copado-hx not found, using mock mode\n");
        }
      }
      const executor = new WorkflowExecutor(intent, commandRunner);
      const unsubJobStart = eventBus.on("JOB_STARTED", (e) => {
        this.log(`\u27F3  Step ${e.payload.stepIndex + 1}: ${e.payload.step}`);
      });
      const unsubJobDone = eventBus.on("JOB_COMPLETED", (e) => {
        if (e.payload.status === "success") {
          this.log(`\u2705 Step ${e.payload.stepIndex + 1} completed (${Math.round(e.payload.duration / 1e3)}s)`);
        }
      });
      const result = await executor.execute();
      unsubJobStart();
      unsubJobDone();
      const duration = result.duration;
      const mins = Math.floor(duration / 6e4);
      const secs = Math.floor(duration % 6e4 / 1e3);
      const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      this.log(`
\u2728 Flow complete in ${timeStr}`);
      memory.addCommand(input, intent.type, true);
      telemetry.trackWorkflow(
        executor.getWorkflowId(),
        intent.type,
        intent.steps.length,
        true,
        duration
      );
      if (flags.json) {
        this.log(JSON.stringify(result, null, 2));
      }
    } catch (error) {
      memory.addCommand(input, "UNKNOWN", false);
      telemetry.trackError(error.message, input);
      this.error(`
\u274C ${error.message}`);
    } finally {
      trackEnd();
      telemetry.flush();
    }
  }
  showWelcome() {
    this.log(`
\u{1F916} copado-flow \u2014 Natural Language DevOps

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
  askApproval(message) {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      rl.question(`${message} [Y/n]: `, (answer) => {
        rl.close();
        resolve(
          answer.trim() === "" || answer.toLowerCase() === "y" || answer.toLowerCase() === "yes"
        );
      });
    });
  }
};
export {
  MainCommand as default
};
