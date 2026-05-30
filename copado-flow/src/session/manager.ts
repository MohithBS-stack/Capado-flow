// ─────────────────────────────────────────────
// copado-flow — Session Manager
// ─────────────────────────────────────────────
// Persists working context between CLI sessions.

import * as fs from "fs";
import * as path from "path";
import { Session } from "../types";

const SESSION_DIR = ".copado-flow";
const SESSION_FILE = "session.json";
const MAX_RECENT_COMMANDS = 20;

export class SessionManager {
  private sessionPath: string;
  private session: Session;

  constructor(projectRoot?: string) {
    const root = projectRoot || process.cwd();
    this.sessionPath = path.join(root, SESSION_DIR, SESSION_FILE);
    this.session = this.load();
  }

  /**
   * Load session from disk.
   */
  private load(): Session {
    try {
      if (fs.existsSync(this.sessionPath)) {
        const raw = fs.readFileSync(this.sessionPath, "utf-8");
        return JSON.parse(raw);
      }
    } catch {
      // Corrupted session, start fresh
    }

    return {
      timestamp: Date.now(),
      recentCommands: [],
    };
  }

  /**
   * Save session to disk.
   */
  private save(): void {
    try {
      const dir = path.dirname(this.sessionPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      this.session.timestamp = Date.now();
      fs.writeFileSync(this.sessionPath, JSON.stringify(this.session, null, 2));
    } catch (err: any) {
      console.warn(`⚠️  Failed to save session: ${err.message}`);
    }
  }

  /**
   * Get the current session.
   */
  get(): Session {
    return { ...this.session };
  }

  /**
   * Set the active user story.
   */
  setUserStory(userStoryId: string): void {
    this.session.userStoryId = userStoryId;
    this.save();
  }

  /**
   * Set the active pipeline.
   */
  setPipeline(pipelineId: string): void {
    this.session.pipelineId = pipelineId;
    this.save();
  }

  /**
   * Set the current environment.
   */
  setEnvironment(env: string): void {
    this.session.currentEnv = env;
    this.save();
  }

  /**
   * Set the org alias.
   */
  setOrgAlias(alias: string): void {
    this.session.orgAlias = alias;
    this.save();
  }

  /**
   * Record a command.
   */
  addCommand(command: string): void {
    this.session.lastCommand = command;

    if (!this.session.recentCommands) {
      this.session.recentCommands = [];
    }

    this.session.recentCommands.unshift(command);
    if (this.session.recentCommands.length > MAX_RECENT_COMMANDS) {
      this.session.recentCommands = this.session.recentCommands.slice(0, MAX_RECENT_COMMANDS);
    }

    this.save();
  }

  /**
   * Update multiple session fields.
   */
  update(partial: Partial<Session>): void {
    Object.assign(this.session, partial);
    this.save();
  }

  /**
   * Clear the session.
   */
  clear(): void {
    this.session = {
      timestamp: Date.now(),
      recentCommands: [],
    };
    this.save();
  }

  /**
   * Display session information.
   */
  display(): string {
    const lines: string[] = ["┌─ Session Context ────────────────────────┐"];

    if (this.session.userStoryId) {
      lines.push(`│  User Story: ${this.session.userStoryId.padEnd(27)}│`);
    }
    if (this.session.pipelineId) {
      lines.push(`│  Pipeline:   ${this.session.pipelineId.padEnd(27)}│`);
    }
    if (this.session.currentEnv) {
      lines.push(`│  Environment: ${this.session.currentEnv.padEnd(26)}│`);
    }
    if (this.session.orgAlias) {
      lines.push(`│  Org:        ${this.session.orgAlias.padEnd(27)}│`);
    }
    if (this.session.lastCommand) {
      lines.push(`│  Last cmd:   ${this.session.lastCommand.substring(0, 27).padEnd(27)}│`);
    }

    const age = Math.round((Date.now() - this.session.timestamp) / 60000);
    lines.push(`│  Updated:    ${age}m ago${" ".repeat(Math.max(0, 23 - `${age}m ago`.length))}│`);

    if (lines.length === 1) {
      lines.push("│  No active session                       │");
    }

    lines.push("└──────────────────────────────────────────┘");

    return lines.join("\n");
  }
}

// Singleton
let _instance: SessionManager | null = null;
export function getSessionManager(projectRoot?: string): SessionManager {
  if (!_instance) {
    _instance = new SessionManager(projectRoot);
  }
  return _instance;
}
