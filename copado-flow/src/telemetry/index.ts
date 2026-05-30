// ─────────────────────────────────────────────
// copado-flow — Telemetry System
// ─────────────────────────────────────────────
// Tracks usage metrics locally. NEVER collects
// secrets, credentials, or personally identifiable
// information.

import * as fs from "fs";
import * as path from "path";
import { TelemetryEvent } from "../types";
import { sanitizeObject } from "../utils/sanitize";

const TELEMETRY_DIR = ".copado-flow/telemetry";
const MAX_EVENTS = 1000;

// Properties that are NEVER tracked
const FORBIDDEN_KEYS = [
  "password", "token", "secret", "key", "credential",
  "authorization", "apiKey", "api_key", "accessToken",
  "refreshToken", "cookie", "session",
];

class TelemetryTracker {
  private enabled: boolean;
  private events: TelemetryEvent[] = [];
  private sessionId: string;
  private baseDir: string;

  constructor(projectRoot?: string) {
    const root = projectRoot || process.cwd();
    this.baseDir = path.join(root, TELEMETRY_DIR);
    this.enabled = this.checkEnabled();
    this.sessionId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }

  /**
   * Check if telemetry is enabled (opt-in).
   */
  private checkEnabled(): boolean {
    try {
      const configPath = path.join(
        path.dirname(this.baseDir),
        "config.json"
      );
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
        return config.telemetry?.enabled === true;
      }
    } catch {
      // Default: enabled for local tracking
    }
    return true; // Local tracking only, opt-in for remote
  }

  /**
   * Track an event.
   */
  track(event: string, properties: Record<string, any> = {}): void {
    if (!this.enabled) return;

    // Strip forbidden keys
    const safeProps = this.sanitizeProperties(properties);

    const telemetryEvent: TelemetryEvent = {
      event,
      properties: safeProps,
      timestamp: Date.now(),
      sessionId: this.sessionId,
    };

    this.events.push(telemetryEvent);

    // Trim in-memory buffer
    if (this.events.length > MAX_EVENTS) {
      this.events = this.events.slice(-MAX_EVENTS);
    }
  }

  /**
   * Track a timed event. Returns a function to call when the event completes.
   */
  trackTimed(event: string, properties: Record<string, any> = {}): () => void {
    const start = Date.now();

    return () => {
      this.track(event, {
        ...properties,
        duration: Date.now() - start,
      });
    };
  }

  /**
   * Track a workflow execution.
   */
  trackWorkflow(
    workflowId: string,
    intentType: string,
    steps: number,
    success: boolean,
    duration: number
  ): void {
    this.track("workflow_execution", {
      workflowId,
      intentType,
      steps,
      success,
      duration,
    });
  }

  /**
   * Track an error.
   */
  trackError(error: string, context?: string): void {
    this.track("error", {
      error: error.substring(0, 200), // Truncate to avoid huge payloads
      context: context?.substring(0, 100),
    });
  }

  /**
   * Track agent usage.
   */
  trackAgent(agent: string, mock: boolean, duration: number): void {
    this.track("agent_usage", { agent, mock, duration });
  }

  /**
   * Flush events to disk.
   */
  flush(): void {
    if (this.events.length === 0) return;

    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }

      const fileName = `events-${new Date().toISOString().split("T")[0]}.jsonl`;
      const filePath = path.join(this.baseDir, fileName);

      const lines = this.events.map((e) => JSON.stringify(e)).join("\n") + "\n";

      fs.appendFileSync(filePath, lines);
      this.events = [];
    } catch (err: any) {
      console.warn(`⚠️  Failed to flush telemetry: ${err.message}`);
    }
  }

  /**
   * Get summary statistics.
   */
  getSummary(): {
    totalEvents: number;
    workflows: number;
    errors: number;
    agentCalls: number;
  } {
    try {
      if (!fs.existsSync(this.baseDir)) return { totalEvents: 0, workflows: 0, errors: 0, agentCalls: 0 };

      const files = fs.readdirSync(this.baseDir).filter((f) => f.endsWith(".jsonl"));

      let totalEvents = 0;
      let workflows = 0;
      let errors = 0;
      let agentCalls = 0;

      for (const file of files) {
        const lines = fs.readFileSync(path.join(this.baseDir, file), "utf-8").split("\n").filter(Boolean);

        for (const line of lines) {
          try {
            const event = JSON.parse(line);
            totalEvents++;
            if (event.event === "workflow_execution") workflows++;
            if (event.event === "error") errors++;
            if (event.event === "agent_usage") agentCalls++;
          } catch {
            // Skip malformed lines
          }
        }
      }

      return { totalEvents, workflows, errors, agentCalls };
    } catch {
      return { totalEvents: 0, workflows: 0, errors: 0, agentCalls: 0 };
    }
  }

  /**
   * Enable or disable telemetry.
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Sanitize properties — remove any forbidden keys.
   */
  private sanitizeProperties(
    props: Record<string, any>
  ): Record<string, any> {
    const result: Record<string, any> = {};

    for (const [key, value] of Object.entries(props)) {
      const keyLower = key.toLowerCase();

      if (FORBIDDEN_KEYS.some((fk) => keyLower.includes(fk))) {
        continue; // Skip this key entirely
      }

      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        result[key] = sanitizeObject(value);
      } else if (typeof value === "string" && value.length > 500) {
        result[key] = value.substring(0, 500) + "...[truncated]";
      } else {
        result[key] = value;
      }
    }

    return result;
  }
}

export const telemetry = new TelemetryTracker();
export { TelemetryTracker };
