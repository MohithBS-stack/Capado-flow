// ─────────────────────────────────────────────
// copado-flow — copado-hx Real Command Runner
// ─────────────────────────────────────────────
// Wraps actual copado-hx CLI via child_process.
// Falls back to mock when copado-hx is not installed.

import { exec } from "child_process";
import { promisify } from "util";
import {
  CommitArgs,
  CommitResult,
  PromoteArgs,
  PromoteResult,
  TestArgs,
  TestResult,
  DeployArgs,
  DeployResult,
} from "../types";

const execAsync = promisify(exec);

export class CopadoHx {
  private timeout: number;

  constructor(timeout = 120000) {
    this.timeout = timeout;
  }

  /**
   * Check if copado-hx is installed and accessible.
   */
  async isAvailable(): Promise<boolean> {
    try {
      await execAsync("copado-hx --version", { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Show user story details.
   */
  async story(args?: any): Promise<any> {
    const cmd = args?.id
      ? `copado-hx story show --id ${args.id} --json`
      : `copado-hx story show --json`;

    const { stdout } = await execAsync(cmd, { timeout: this.timeout });
    return JSON.parse(stdout);
  }

  /**
   * List user stories.
   */
  async storyList(): Promise<any[]> {
    const { stdout } = await execAsync("copado-hx story list --json", {
      timeout: this.timeout,
    });
    return JSON.parse(stdout);
  }

  /**
   * Commit metadata changes.
   */
  async commit(args: CommitArgs): Promise<CommitResult> {
    const message = args.message.replace(/"/g, '\\"');
    const filesArg = args.files ? `--files ${args.files.join(",")}` : "";
    const storyArg = args.userStoryId ? `--story ${args.userStoryId}` : "";

    const { stdout } = await execAsync(
      `copado-hx commit --message "${message}" ${filesArg} ${storyArg} --json`,
      { timeout: this.timeout }
    );

    return JSON.parse(stdout);
  }

  /**
   * Promote to target environment.
   */
  async promote(args: PromoteArgs): Promise<PromoteResult> {
    const validateFlag = args.validateOnly ? "--validate" : "";
    const storyArg = args.userStoryId ? `--story ${args.userStoryId}` : "";

    const { stdout } = await execAsync(
      `copado-hx promote --env ${args.env} ${validateFlag} ${storyArg} --json`,
      { timeout: this.timeout }
    );

    return JSON.parse(stdout);
  }

  /**
   * Run test suite.
   */
  async test(args: TestArgs): Promise<TestResult> {
    const suiteArg = args.suite ? `--suite ${args.suite}` : "";
    const classesArg = args.classes ? `--classes ${args.classes.join(",")}` : "";

    const { stdout } = await execAsync(
      `copado-hx test run ${suiteArg} ${classesArg} --json`,
      { timeout: this.timeout }
    );

    return JSON.parse(stdout);
  }

  /**
   * Deploy to target environment.
   */
  async deploy(args: DeployArgs): Promise<DeployResult> {
    const validateFlag = args.validateOnly ? "--validate" : "";
    const storyArg = args.userStoryId ? `--story ${args.userStoryId}` : "";

    const { stdout } = await execAsync(
      `copado-hx deploy --env ${args.env} ${validateFlag} ${storyArg} --json`,
      { timeout: this.timeout }
    );

    return JSON.parse(stdout);
  }

  /**
   * Check pipeline status.
   */
  async status(): Promise<any> {
    const { stdout } = await execAsync("copado-hx status --json", {
      timeout: this.timeout,
    });
    return JSON.parse(stdout);
  }

  /**
   * Rollback last deployment.
   */
  async rollback(args: any): Promise<any> {
    const envArg = args?.env ? `--env ${args.env}` : "";

    const { stdout } = await execAsync(
      `copado-hx rollback ${envArg} --json`,
      { timeout: this.timeout }
    );

    return JSON.parse(stdout);
  }

  /**
   * Execute arbitrary copado-hx command.
   */
  async exec(command: string): Promise<any> {
    const { stdout } = await execAsync(`copado-hx ${command} --json`, {
      timeout: this.timeout,
    });

    try {
      return JSON.parse(stdout);
    } catch {
      return { output: stdout };
    }
  }
}
