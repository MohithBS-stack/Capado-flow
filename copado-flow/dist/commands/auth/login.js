import {
  getCredentialManager
} from "../../chunk-S3UM5ES3.js";

// src/commands/auth/login.ts
import { Command, Flags } from "@oclif/core";
import readline from "readline";
var AuthLoginCommand = class _AuthLoginCommand extends Command {
  static description = "Configure credentials for Copado and Anthropic APIs";
  static examples = [
    "$ copado-flow auth login",
    "$ copado-flow auth login --token <copado-token>"
  ];
  static flags = {
    token: Flags.string({
      description: "Copado API token",
      required: false
    }),
    "anthropic-key": Flags.string({
      description: "Anthropic API key for Claude",
      required: false
    })
  };
  async run() {
    const { flags } = await this.parse(_AuthLoginCommand);
    const credManager = getCredentialManager();
    this.log("\n\u{1F510} copado-flow Authentication Setup\n");
    let copadoToken = flags.token;
    let anthropicKey = flags["anthropic-key"];
    if (!copadoToken) {
      copadoToken = await this.prompt("Copado API Token (press Enter to skip)");
    }
    if (!anthropicKey) {
      anthropicKey = await this.prompt("Anthropic API Key (press Enter to skip)");
    }
    const copadoOrgUrl = await this.prompt("Copado Org URL (press Enter to skip)");
    const creds = {};
    if (copadoToken) creds.copadoApiToken = copadoToken;
    if (anthropicKey) creds.anthropicApiKey = anthropicKey;
    if (copadoOrgUrl) creds.copadoOrgUrl = copadoOrgUrl;
    if (Object.keys(creds).length > 0) {
      credManager.store(creds);
      this.log("\n\u2705 Credentials stored securely.");
      if (creds.anthropicApiKey) {
        this.log("   \u2713 Anthropic API key \u2014 Claude NLP enabled");
      }
      if (creds.copadoApiToken) {
        this.log("   \u2713 Copado API token \u2014 live API calls enabled");
      }
      if (creds.copadoOrgUrl) {
        this.log(`   \u2713 Org URL: ${creds.copadoOrgUrl}`);
      }
    } else {
      this.log("\n\u26A0\uFE0F  No credentials provided. copado-flow will run in mock mode.");
    }
    this.log("\n\u{1F4A1} You can also set ANTHROPIC_API_KEY as an environment variable.\n");
  }
  prompt(message) {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      rl.question(`  ${message}: `, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    });
  }
};
export {
  AuthLoginCommand as default
};
