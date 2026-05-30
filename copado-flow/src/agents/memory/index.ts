// ─────────────────────────────────────────────
// copado-flow — Agent Memory
// ─────────────────────────────────────────────
// Persists agent context across sessions:
// current story, recent commands, deployment
// history, test history, and agent notes.

import * as fs from "fs";
import * as path from "path";

export interface AgentMemoryData {
  current_story: {
    id: string;
    name: string;
    status: string;
    lastUpdated: number;
  } | null;
  recent_commands: Array<{
    input: string;
    intent: string;
    timestamp: number;
    success: boolean;
  }>;
  deployment_history: Array<{
    env: string;
    status: string;
    timestamp: number;
    components: string[];
    userStory: string;
    duration?: number;
  }>;
  test_history: Array<{
    suite: string;
    status: string;
    timestamp: number;
    passed: number;
    failed: number;
    coverage?: number;
  }>;
  agent_notes: Array<{
    agent: string;
    note: string;
    timestamp: number;
    context?: string;
  }>;
}

const DEFAULT_MEMORY: AgentMemoryData = {
  current_story: null,
  recent_commands: [],
  deployment_history: [],
  test_history: [],
  agent_notes: [],
};

const MAX_RECENT_COMMANDS = 50;
const MAX_DEPLOYMENT_HISTORY = 100;
const MAX_TEST_HISTORY = 100;
const MAX_AGENT_NOTES = 200;

export class AgentMemory {
  private memoryDir: string;
  private memoryFile: string;
  private data: AgentMemoryData;

  constructor(projectRoot?: string) {
    const root = projectRoot || process.cwd();
    this.memoryDir = path.join(root, ".copado-flow", "memory");
    this.memoryFile = path.join(this.memoryDir, "agent-memory.json");
    this.data = this.load();
  }

  /**
   * Load memory from disk.
   */
  private load(): AgentMemoryData {
    try {
      if (fs.existsSync(this.memoryFile)) {
        const raw = fs.readFileSync(this.memoryFile, "utf-8");
        return { ...DEFAULT_MEMORY, ...JSON.parse(raw) };
      }
    } catch {
      // Corrupted file, reset
    }
    return { ...DEFAULT_MEMORY };
  }

  /**
   * Save memory to disk.
   */
  private save(): void {
    try {
      if (!fs.existsSync(this.memoryDir)) {
        fs.mkdirSync(this.memoryDir, { recursive: true });
      }
      fs.writeFileSync(this.memoryFile, JSON.stringify(this.data, null, 2));
    } catch (err: any) {
      console.warn(`⚠️  Failed to save agent memory: ${err.message}`);
    }
  }

  // ── Current Story ──

  setCurrentStory(story: { id: string; name: string; status: string }): void {
    this.data.current_story = { ...story, lastUpdated: Date.now() };
    this.save();
  }

  getCurrentStory(): AgentMemoryData["current_story"] {
    return this.data.current_story;
  }

  clearCurrentStory(): void {
    this.data.current_story = null;
    this.save();
  }

  // ── Recent Commands ──

  addCommand(input: string, intent: string, success: boolean): void {
    this.data.recent_commands.unshift({
      input,
      intent,
      timestamp: Date.now(),
      success,
    });

    if (this.data.recent_commands.length > MAX_RECENT_COMMANDS) {
      this.data.recent_commands = this.data.recent_commands.slice(0, MAX_RECENT_COMMANDS);
    }

    this.save();
  }

  getRecentCommands(limit = 10): AgentMemoryData["recent_commands"] {
    return this.data.recent_commands.slice(0, limit);
  }

  // ── Deployment History ──

  addDeployment(deployment: {
    env: string;
    status: string;
    components: string[];
    userStory: string;
    duration?: number;
  }): void {
    this.data.deployment_history.unshift({
      ...deployment,
      timestamp: Date.now(),
    });

    if (this.data.deployment_history.length > MAX_DEPLOYMENT_HISTORY) {
      this.data.deployment_history = this.data.deployment_history.slice(0, MAX_DEPLOYMENT_HISTORY);
    }

    this.save();
  }

  getDeploymentHistory(limit = 10): AgentMemoryData["deployment_history"] {
    return this.data.deployment_history.slice(0, limit);
  }

  getLastDeployment(env?: string): AgentMemoryData["deployment_history"][0] | undefined {
    if (env) {
      return this.data.deployment_history.find((d) => d.env === env);
    }
    return this.data.deployment_history[0];
  }

  // ── Test History ──

  addTestResult(test: {
    suite: string;
    status: string;
    passed: number;
    failed: number;
    coverage?: number;
  }): void {
    this.data.test_history.unshift({
      ...test,
      timestamp: Date.now(),
    });

    if (this.data.test_history.length > MAX_TEST_HISTORY) {
      this.data.test_history = this.data.test_history.slice(0, MAX_TEST_HISTORY);
    }

    this.save();
  }

  getTestHistory(limit = 10): AgentMemoryData["test_history"] {
    return this.data.test_history.slice(0, limit);
  }

  // ── Agent Notes ──

  addNote(agent: string, note: string, context?: string): void {
    this.data.agent_notes.unshift({
      agent,
      note,
      timestamp: Date.now(),
      context,
    });

    if (this.data.agent_notes.length > MAX_AGENT_NOTES) {
      this.data.agent_notes = this.data.agent_notes.slice(0, MAX_AGENT_NOTES);
    }

    this.save();
  }

  getNotes(agent?: string, limit = 10): AgentMemoryData["agent_notes"] {
    let notes = this.data.agent_notes;
    if (agent) {
      notes = notes.filter((n) => n.agent === agent);
    }
    return notes.slice(0, limit);
  }

  // ── Full Memory ──

  getAll(): AgentMemoryData {
    return { ...this.data };
  }

  clear(): void {
    this.data = { ...DEFAULT_MEMORY };
    this.save();
  }

  /**
   * Build a context summary for the NLP layer.
   */
  buildContextSummary(): string {
    const parts: string[] = [];

    if (this.data.current_story) {
      parts.push(
        `Active story: ${this.data.current_story.id} - ${this.data.current_story.name} (${this.data.current_story.status})`
      );
    }

    const lastDeploy = this.getLastDeployment();
    if (lastDeploy) {
      const ago = Math.round((Date.now() - lastDeploy.timestamp) / 60000);
      parts.push(
        `Last deployment: ${lastDeploy.env} (${lastDeploy.status}, ${ago}m ago)`
      );
    }

    const lastTest = this.data.test_history[0];
    if (lastTest) {
      parts.push(
        `Last test: ${lastTest.suite} (${lastTest.passed}/${lastTest.passed + lastTest.failed} passed)`
      );
    }

    const recentCmds = this.data.recent_commands.slice(0, 3);
    if (recentCmds.length > 0) {
      parts.push(
        `Recent: ${recentCmds.map((c) => c.input).join(", ")}`
      );
    }

    return parts.join("\n") || "No prior context.";
  }
}

// Singleton
let _instance: AgentMemory | null = null;
export function getAgentMemory(projectRoot?: string): AgentMemory {
  if (!_instance) {
    _instance = new AgentMemory(projectRoot);
  }
  return _instance;
}
