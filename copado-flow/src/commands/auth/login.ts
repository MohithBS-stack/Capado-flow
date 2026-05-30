// ─────────────────────────────────────────────
// copado-flow — Auth Login Command
// ─────────────────────────────────────────────

import { Command, Flags } from "@oclif/core";
import { getCredentialManager } from "../../auth/credentials";
import readline from "readline";

export default class AuthLoginCommand extends Command {
  static description = "Configure credentials for Copado and Anthropic APIs";

  static examples = [
    "$ copado-flow auth login",
    "$ copado-flow auth login --token <copado-token>",
  ];

  static flags = {
    token: Flags.string({
      description: "Copado API token",
      required: false,
    }),
    "anthropic-key": Flags.string({
      description: "Anthropic API key for Claude",
      required: false,
    }),
  };

  async run(): Promise<void> {
    const { flags } = await this.parse(AuthLoginCommand);
    const credManager = getCredentialManager();

    this.log("\n🔐 copado-flow Authentication Setup\n");

    let copadoToken = flags.token;
    let anthropicKey = flags["anthropic-key"];

    // Interactive prompts if not provided via flags
    if (!copadoToken) {
      copadoToken = await this.prompt("Copado API Token (press Enter to skip)");
    }

    if (!anthropicKey) {
      anthropicKey = await this.prompt("Anthropic API Key (press Enter to skip)");
    }

    const copadoOrgUrl = await this.prompt("Copado Org URL (press Enter to skip)");

    // Store credentials
    const creds: any = {};
    if (copadoToken) creds.copadoApiToken = copadoToken;
    if (anthropicKey) creds.anthropicApiKey = anthropicKey;
    if (copadoOrgUrl) creds.copadoOrgUrl = copadoOrgUrl;

    if (Object.keys(creds).length > 0) {
      credManager.store(creds);
      this.log("\n✅ Credentials stored securely.");

      if (creds.anthropicApiKey) {
        this.log("   ✓ Anthropic API key — Claude NLP enabled");
      }
      if (creds.copadoApiToken) {
        this.log("   ✓ Copado API token — live API calls enabled");
      }
      if (creds.copadoOrgUrl) {
        this.log(`   ✓ Org URL: ${creds.copadoOrgUrl}`);
      }
    } else {
      this.log("\n⚠️  No credentials provided. copado-flow will run in mock mode.");
    }

    this.log("\n💡 You can also set ANTHROPIC_API_KEY as an environment variable.\n");
  }

  private prompt(message: string): Promise<string> {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      rl.question(`  ${message}: `, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    });
  }
}
