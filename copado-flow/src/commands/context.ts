// ─────────────────────────────────────────────
// copado-flow — Context Command
// ─────────────────────────────────────────────
// Show and manage session context.

import { Command, Args } from "@oclif/core";
import { getSessionManager } from "../session/manager";
import { getAgentMemory } from "../agents/memory";

export default class ContextCommand extends Command {
  static description = "Show or manage session context";

  static examples = [
    "$ copado-flow context",
    "$ copado-flow context clear",
    "$ copado-flow context set story US-1234",
  ];

  static args = {
    action: Args.string({
      description: "Action: show (default), clear, set",
      required: false,
      default: "show",
    }),
    key: Args.string({
      description: "Key to set (story, pipeline, env, org)",
      required: false,
    }),
    value: Args.string({
      description: "Value to set",
      required: false,
    }),
  };

  async run(): Promise<void> {
    const { args } = await this.parse(ContextCommand);
    const session = getSessionManager();
    const memory = getAgentMemory();

    switch (args.action) {
      case "show":
      case undefined:
        this.log(session.display());
        this.log("");

        // Show recent commands from memory
        const recent = memory.getRecentCommands(5);
        if (recent.length > 0) {
          this.log("Recent commands:");
          recent.forEach((cmd) => {
            const icon = cmd.success ? "✓" : "✗";
            const color = cmd.success ? "" : "(failed)";
            this.log(`  ${icon} ${cmd.input} ${color}`);
          });
        }

        // Show last deployment
        const lastDeploy = memory.getLastDeployment();
        if (lastDeploy) {
          const ago = Math.round((Date.now() - lastDeploy.timestamp) / 60000);
          this.log(`\nLast deployment: ${lastDeploy.env} (${lastDeploy.status}, ${ago}m ago)`);
        }
        break;

      case "clear":
        session.clear();
        memory.clear();
        this.log("✅ Session context cleared.");
        break;

      case "set":
        if (!args.key || !args.value) {
          this.error("Usage: copado-flow context set <key> <value>");
          return;
        }

        switch (args.key) {
          case "story":
            session.setUserStory(args.value);
            memory.setCurrentStory({ id: args.value, name: args.value, status: "In Progress" });
            this.log(`✅ Active story set to ${args.value}`);
            break;
          case "pipeline":
            session.setPipeline(args.value);
            this.log(`✅ Pipeline set to ${args.value}`);
            break;
          case "env":
          case "environment":
            session.setEnvironment(args.value);
            this.log(`✅ Environment set to ${args.value}`);
            break;
          case "org":
            session.setOrgAlias(args.value);
            this.log(`✅ Org alias set to ${args.value}`);
            break;
          default:
            this.error(`Unknown key: ${args.key}. Valid keys: story, pipeline, env, org`);
        }
        break;

      default:
        this.error(`Unknown action: ${args.action}. Valid actions: show, clear, set`);
    }
  }
}
