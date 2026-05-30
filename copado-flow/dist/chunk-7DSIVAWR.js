// src/agents/memory/index.ts
import * as fs from "fs";
import * as path from "path";
var DEFAULT_MEMORY = {
  current_story: null,
  recent_commands: [],
  deployment_history: [],
  test_history: [],
  agent_notes: []
};
var MAX_RECENT_COMMANDS = 50;
var MAX_DEPLOYMENT_HISTORY = 100;
var MAX_TEST_HISTORY = 100;
var MAX_AGENT_NOTES = 200;
var AgentMemory = class {
  memoryDir;
  memoryFile;
  data;
  constructor(projectRoot) {
    const root = projectRoot || process.cwd();
    this.memoryDir = path.join(root, ".copado-flow", "memory");
    this.memoryFile = path.join(this.memoryDir, "agent-memory.json");
    this.data = this.load();
  }
  /**
   * Load memory from disk.
   */
  load() {
    try {
      if (fs.existsSync(this.memoryFile)) {
        const raw = fs.readFileSync(this.memoryFile, "utf-8");
        return { ...DEFAULT_MEMORY, ...JSON.parse(raw) };
      }
    } catch {
    }
    return { ...DEFAULT_MEMORY };
  }
  /**
   * Save memory to disk.
   */
  save() {
    try {
      if (!fs.existsSync(this.memoryDir)) {
        fs.mkdirSync(this.memoryDir, { recursive: true });
      }
      fs.writeFileSync(this.memoryFile, JSON.stringify(this.data, null, 2));
    } catch (err) {
      console.warn(`\u26A0\uFE0F  Failed to save agent memory: ${err.message}`);
    }
  }
  // ── Current Story ──
  setCurrentStory(story) {
    this.data.current_story = { ...story, lastUpdated: Date.now() };
    this.save();
  }
  getCurrentStory() {
    return this.data.current_story;
  }
  clearCurrentStory() {
    this.data.current_story = null;
    this.save();
  }
  // ── Recent Commands ──
  addCommand(input, intent, success) {
    this.data.recent_commands.unshift({
      input,
      intent,
      timestamp: Date.now(),
      success
    });
    if (this.data.recent_commands.length > MAX_RECENT_COMMANDS) {
      this.data.recent_commands = this.data.recent_commands.slice(0, MAX_RECENT_COMMANDS);
    }
    this.save();
  }
  getRecentCommands(limit = 10) {
    return this.data.recent_commands.slice(0, limit);
  }
  // ── Deployment History ──
  addDeployment(deployment) {
    this.data.deployment_history.unshift({
      ...deployment,
      timestamp: Date.now()
    });
    if (this.data.deployment_history.length > MAX_DEPLOYMENT_HISTORY) {
      this.data.deployment_history = this.data.deployment_history.slice(0, MAX_DEPLOYMENT_HISTORY);
    }
    this.save();
  }
  getDeploymentHistory(limit = 10) {
    return this.data.deployment_history.slice(0, limit);
  }
  getLastDeployment(env) {
    if (env) {
      return this.data.deployment_history.find((d) => d.env === env);
    }
    return this.data.deployment_history[0];
  }
  // ── Test History ──
  addTestResult(test) {
    this.data.test_history.unshift({
      ...test,
      timestamp: Date.now()
    });
    if (this.data.test_history.length > MAX_TEST_HISTORY) {
      this.data.test_history = this.data.test_history.slice(0, MAX_TEST_HISTORY);
    }
    this.save();
  }
  getTestHistory(limit = 10) {
    return this.data.test_history.slice(0, limit);
  }
  // ── Agent Notes ──
  addNote(agent, note, context) {
    this.data.agent_notes.unshift({
      agent,
      note,
      timestamp: Date.now(),
      context
    });
    if (this.data.agent_notes.length > MAX_AGENT_NOTES) {
      this.data.agent_notes = this.data.agent_notes.slice(0, MAX_AGENT_NOTES);
    }
    this.save();
  }
  getNotes(agent, limit = 10) {
    let notes = this.data.agent_notes;
    if (agent) {
      notes = notes.filter((n) => n.agent === agent);
    }
    return notes.slice(0, limit);
  }
  // ── Full Memory ──
  getAll() {
    return { ...this.data };
  }
  clear() {
    this.data = { ...DEFAULT_MEMORY };
    this.save();
  }
  /**
   * Build a context summary for the NLP layer.
   */
  buildContextSummary() {
    const parts = [];
    if (this.data.current_story) {
      parts.push(
        `Active story: ${this.data.current_story.id} - ${this.data.current_story.name} (${this.data.current_story.status})`
      );
    }
    const lastDeploy = this.getLastDeployment();
    if (lastDeploy) {
      const ago = Math.round((Date.now() - lastDeploy.timestamp) / 6e4);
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
};
var _instance = null;
function getAgentMemory(projectRoot) {
  if (!_instance) {
    _instance = new AgentMemory(projectRoot);
  }
  return _instance;
}

// src/session/manager.ts
import * as fs2 from "fs";
import * as path2 from "path";
var SESSION_DIR = ".copado-flow";
var SESSION_FILE = "session.json";
var MAX_RECENT_COMMANDS2 = 20;
var SessionManager = class {
  sessionPath;
  session;
  constructor(projectRoot) {
    const root = projectRoot || process.cwd();
    this.sessionPath = path2.join(root, SESSION_DIR, SESSION_FILE);
    this.session = this.load();
  }
  /**
   * Load session from disk.
   */
  load() {
    try {
      if (fs2.existsSync(this.sessionPath)) {
        const raw = fs2.readFileSync(this.sessionPath, "utf-8");
        return JSON.parse(raw);
      }
    } catch {
    }
    return {
      timestamp: Date.now(),
      recentCommands: []
    };
  }
  /**
   * Save session to disk.
   */
  save() {
    try {
      const dir = path2.dirname(this.sessionPath);
      if (!fs2.existsSync(dir)) {
        fs2.mkdirSync(dir, { recursive: true });
      }
      this.session.timestamp = Date.now();
      fs2.writeFileSync(this.sessionPath, JSON.stringify(this.session, null, 2));
    } catch (err) {
      console.warn(`\u26A0\uFE0F  Failed to save session: ${err.message}`);
    }
  }
  /**
   * Get the current session.
   */
  get() {
    return { ...this.session };
  }
  /**
   * Set the active user story.
   */
  setUserStory(userStoryId) {
    this.session.userStoryId = userStoryId;
    this.save();
  }
  /**
   * Set the active pipeline.
   */
  setPipeline(pipelineId) {
    this.session.pipelineId = pipelineId;
    this.save();
  }
  /**
   * Set the current environment.
   */
  setEnvironment(env) {
    this.session.currentEnv = env;
    this.save();
  }
  /**
   * Set the org alias.
   */
  setOrgAlias(alias) {
    this.session.orgAlias = alias;
    this.save();
  }
  /**
   * Record a command.
   */
  addCommand(command) {
    this.session.lastCommand = command;
    if (!this.session.recentCommands) {
      this.session.recentCommands = [];
    }
    this.session.recentCommands.unshift(command);
    if (this.session.recentCommands.length > MAX_RECENT_COMMANDS2) {
      this.session.recentCommands = this.session.recentCommands.slice(0, MAX_RECENT_COMMANDS2);
    }
    this.save();
  }
  /**
   * Update multiple session fields.
   */
  update(partial) {
    Object.assign(this.session, partial);
    this.save();
  }
  /**
   * Clear the session.
   */
  clear() {
    this.session = {
      timestamp: Date.now(),
      recentCommands: []
    };
    this.save();
  }
  /**
   * Display session information.
   */
  display() {
    const lines = ["\u250C\u2500 Session Context \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2510"];
    if (this.session.userStoryId) {
      lines.push(`\u2502  User Story: ${this.session.userStoryId.padEnd(27)}\u2502`);
    }
    if (this.session.pipelineId) {
      lines.push(`\u2502  Pipeline:   ${this.session.pipelineId.padEnd(27)}\u2502`);
    }
    if (this.session.currentEnv) {
      lines.push(`\u2502  Environment: ${this.session.currentEnv.padEnd(26)}\u2502`);
    }
    if (this.session.orgAlias) {
      lines.push(`\u2502  Org:        ${this.session.orgAlias.padEnd(27)}\u2502`);
    }
    if (this.session.lastCommand) {
      lines.push(`\u2502  Last cmd:   ${this.session.lastCommand.substring(0, 27).padEnd(27)}\u2502`);
    }
    const age = Math.round((Date.now() - this.session.timestamp) / 6e4);
    lines.push(`\u2502  Updated:    ${age}m ago${" ".repeat(Math.max(0, 23 - `${age}m ago`.length))}\u2502`);
    if (lines.length === 1) {
      lines.push("\u2502  No active session                       \u2502");
    }
    lines.push("\u2514\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2518");
    return lines.join("\n");
  }
};
var _instance2 = null;
function getSessionManager(projectRoot) {
  if (!_instance2) {
    _instance2 = new SessionManager(projectRoot);
  }
  return _instance2;
}

export {
  getAgentMemory,
  getSessionManager
};
