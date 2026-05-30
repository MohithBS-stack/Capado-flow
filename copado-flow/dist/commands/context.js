import {
  getAgentMemory,
  getSessionManager
} from "../chunk-7DSIVAWR.js";

// src/commands/context.ts
import { Command, Args } from "@oclif/core";
var ContextCommand = class _ContextCommand extends Command {
  static description = "Show or manage session context";
  static examples = [
    "$ copado-flow context",
    "$ copado-flow context clear",
    "$ copado-flow context set story US-1234"
  ];
  static args = {
    action: Args.string({
      description: "Action: show (default), clear, set",
      required: false,
      default: "show"
    }),
    key: Args.string({
      description: "Key to set (story, pipeline, env, org)",
      required: false
    }),
    value: Args.string({
      description: "Value to set",
      required: false
    })
  };
  async run() {
    const { args } = await this.parse(_ContextCommand);
    const session = getSessionManager();
    const memory = getAgentMemory();
    switch (args.action) {
      case "show":
      case void 0:
        this.log(session.display());
        this.log("");
        const recent = memory.getRecentCommands(5);
        if (recent.length > 0) {
          this.log("Recent commands:");
          recent.forEach((cmd) => {
            const icon = cmd.success ? "\u2713" : "\u2717";
            const color = cmd.success ? "" : "(failed)";
            this.log(`  ${icon} ${cmd.input} ${color}`);
          });
        }
        const lastDeploy = memory.getLastDeployment();
        if (lastDeploy) {
          const ago = Math.round((Date.now() - lastDeploy.timestamp) / 6e4);
          this.log(`
Last deployment: ${lastDeploy.env} (${lastDeploy.status}, ${ago}m ago)`);
        }
        break;
      case "clear":
        session.clear();
        memory.clear();
        this.log("\u2705 Session context cleared.");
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
            this.log(`\u2705 Active story set to ${args.value}`);
            break;
          case "pipeline":
            session.setPipeline(args.value);
            this.log(`\u2705 Pipeline set to ${args.value}`);
            break;
          case "env":
          case "environment":
            session.setEnvironment(args.value);
            this.log(`\u2705 Environment set to ${args.value}`);
            break;
          case "org":
            session.setOrgAlias(args.value);
            this.log(`\u2705 Org alias set to ${args.value}`);
            break;
          default:
            this.error(`Unknown key: ${args.key}. Valid keys: story, pipeline, env, org`);
        }
        break;
      default:
        this.error(`Unknown action: ${args.action}. Valid actions: show, clear, set`);
    }
  }
};
export {
  ContextCommand as default
};
