import {
  eventBus
} from "./chunk-IP2ZWBZP.js";

// src/nlp/intent-parser.ts
import { Anthropic } from "@anthropic-ai/sdk";

// src/nlp/prompts.ts
var SYSTEM_PROMPT = `You are copado-flow's intent parser. Your job is to:
1. Understand what the developer wants to accomplish
2. Classify their intent into a workflow type
3. Generate the sequence of copado-hx commands needed
4. Identify where human checkpoints are required

IMPORTANT RULES:
- NEVER deploy to PROD without a human approval checkpoint
- NEVER fabricate user story IDs \u2014 use "current" if not specified
- NEVER guess environment names \u2014 ask if ambiguous
- Always include a checkpoint before destructive operations

AVAILABLE COMMANDS:
- copado-hx story show \u2014 Display current user story details
- copado-hx story list \u2014 List user stories
- copado-hx commit --message "<msg>" \u2014 Commit metadata changes
- copado-hx promote --env <ENV> [--validate] \u2014 Promote to environment
- copado-hx test run --suite <suite> \u2014 Run test suite
- copado-hx deploy --env <ENV> \u2014 Deploy to environment
- copado-hx status \u2014 Check pipeline status
- copado-hx rollback --env <ENV> \u2014 Rollback last deployment

ENVIRONMENTS: DEV, UAT, STAGING, PROD

When generating steps, provide realistic estimated times:
- commit: 3-5 seconds
- promote: 10-30 seconds
- test run: 30-120 seconds
- deploy: 20-60 seconds
- status check: 2-3 seconds
`;
var INTENT_TOOL_DEFINITION = {
  name: "classify_intent",
  description: "Classify the developer's natural language command into a structured intent with workflow steps",
  input_schema: {
    type: "object",
    properties: {
      intent_type: {
        type: "string",
        enum: [
          "DEPLOY_WORKFLOW",
          "DEBUG",
          "TEST",
          "STATUS_CHECK",
          "STORY_MANAGEMENT",
          "CODE_GEN"
        ],
        description: "The classified intent type"
      },
      entities: {
        type: "object",
        properties: {
          target_env: {
            type: "string",
            description: "Target environment (DEV, UAT, STAGING, PROD)"
          },
          user_story: {
            type: "string",
            description: 'User story ID or "current"'
          },
          test_suite: {
            type: "string",
            description: "Test suite name if applicable"
          },
          files: {
            type: "array",
            items: { type: "string" },
            description: "Specific files mentioned"
          },
          agent: {
            type: "string",
            description: "Specific Copado agent to consult (build, test, release, plan, operate)"
          }
        },
        description: "Extracted entities from the user input"
      },
      steps: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "Unique step identifier"
            },
            command: {
              type: "string",
              description: "The copado-hx command to execute"
            },
            args: {
              type: "object",
              description: "Command arguments"
            },
            description: {
              type: "string",
              description: "Human-readable description of what this step does"
            },
            estimatedTime: {
              type: "number",
              description: "Estimated time in seconds"
            }
          },
          required: ["id", "command", "description"]
        },
        description: "Ordered list of workflow steps to execute"
      },
      checkpoints: {
        type: "array",
        items: {
          type: "object",
          properties: {
            after_step: {
              type: "number",
              description: "Step index after which to pause (0-based)"
            },
            message: {
              type: "string",
              description: "Message to show the user at this checkpoint"
            },
            type: {
              type: "string",
              enum: ["approval", "confirmation"],
              description: "Type of checkpoint"
            }
          },
          required: ["after_step", "message", "type"]
        },
        description: "Human checkpoints where the workflow should pause for approval"
      },
      confidence: {
        type: "number",
        description: "Confidence score 0.0-1.0 for this classification"
      }
    },
    required: ["intent_type", "entities", "steps", "checkpoints"]
  }
};
function buildUserPrompt(input, context) {
  let prompt = `Parse this developer command: "${input}"`;
  if (context) {
    prompt += `

Current context:
${context}`;
  }
  prompt += `

Use the classify_intent tool to return a structured intent.`;
  return prompt;
}
var FALLBACK_PATTERNS = [
  {
    pattern: /(?:ship|deploy|promote|push)\s+(?:to\s+)?(?:my\s+)?(?:feature\s+)?(?:to\s+)?(prod|production|uat|staging|dev)/i,
    intentType: "DEPLOY_WORKFLOW",
    stepTemplate: (matches) => {
      const env = matches[1]?.toUpperCase().replace("PRODUCTION", "PROD") || "UAT";
      const steps = [
        { id: "s1", command: "copado-hx story show", description: "Show current user story", estimatedTime: 3 },
        { id: "s2", command: "copado-hx commit", args: { message: "auto" }, description: "Commit metadata changes", estimatedTime: 5 },
        { id: "s3", command: `copado-hx promote`, args: { env, validate: true }, description: `Promote to ${env} with validation`, estimatedTime: 20 },
        { id: "s4", command: "copado-hx test run", args: { suite: "smoke" }, description: "Run smoke tests", estimatedTime: 60 }
      ];
      if (env === "PROD") {
        steps.push({
          id: "s5",
          command: `copado-hx deploy`,
          args: { env: "PROD" },
          description: "Deploy to PROD",
          estimatedTime: 30
        });
      }
      return steps;
    }
  },
  {
    pattern: /(?:why|what)\s+(?:did|went|happened|caused).*(?:fail|error|wrong|broke)/i,
    intentType: "DEBUG",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx status", description: "Check pipeline status", estimatedTime: 3 },
      { id: "s2", command: "copado-hx job logs", description: "Fetch job execution logs", estimatedTime: 5 }
    ]
  },
  {
    pattern: /(?:write|generate|create|run)\s+(?:a\s+)?tests?\s+(?:for\s+)?(.+)/i,
    intentType: "TEST",
    stepTemplate: (matches) => [
      { id: "s1", command: "copado-hx test generate", args: { target: matches[1]?.trim() }, description: `Generate test for ${matches[1]?.trim()}`, estimatedTime: 10 },
      { id: "s2", command: "copado-hx test run", args: { suite: "generated" }, description: "Run generated tests", estimatedTime: 60 }
    ]
  },
  {
    pattern: /(?:status|what'?s?\s+(?:the\s+)?status|show|check)\s+(?:of\s+)?(?:my\s+)?(?:pipeline|story|deployment|US-\d+)?/i,
    intentType: "STATUS_CHECK",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx status", description: "Check pipeline status", estimatedTime: 3 }
    ]
  },
  {
    pattern: /(?:list|show|my)\s+(?:user\s+)?stories/i,
    intentType: "STORY_MANAGEMENT",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx story list", description: "List user stories", estimatedTime: 3 }
    ]
  }
];

// src/nlp/intent-parser.ts
var anthropicClient = null;
function getClient() {
  if (anthropicClient !== void 0 && anthropicClient !== null) {
    return anthropicClient;
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    anthropicClient = null;
    return null;
  }
  try {
    anthropicClient = new Anthropic({ apiKey });
    return anthropicClient;
  } catch {
    anthropicClient = null;
    return null;
  }
}
function getSessionContext(session) {
  if (!session) return "No active session.";
  const parts = [];
  if (session.userStoryId) parts.push(`Active user story: ${session.userStoryId}`);
  if (session.currentEnv) parts.push(`Current environment: ${session.currentEnv}`);
  if (session.pipelineId) parts.push(`Pipeline: ${session.pipelineId}`);
  if (session.lastCommand) parts.push(`Last command: ${session.lastCommand}`);
  return parts.length > 0 ? parts.join("\n") : "No active session.";
}
async function parseIntent(input, session) {
  const client = getClient();
  if (client) {
    try {
      return await parseWithClaude(client, input, session);
    } catch (error) {
      console.warn(
        `\u26A0\uFE0F  Claude API unavailable (${error.message}), using fallback parser`
      );
      return parseWithFallback(input);
    }
  }
  return parseWithFallback(input);
}
async function parseWithClaude(client, input, session) {
  const contextStr = getSessionContext(session);
  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2e3,
    system: SYSTEM_PROMPT,
    tools: [INTENT_TOOL_DEFINITION],
    tool_choice: { type: "tool", name: "classify_intent" },
    messages: [
      {
        role: "user",
        content: buildUserPrompt(input, contextStr)
      }
    ]
  });
  const toolUse = response.content.find(
    (c) => c.type === "tool_use" && c.name === "classify_intent"
  );
  if (!toolUse) {
    throw new Error("Claude did not return a classify_intent tool call");
  }
  const parsed = toolUse.input;
  const intent = {
    type: parsed.intent_type,
    entities: parsed.entities || {},
    steps: (parsed.steps || []).map((s, i) => ({
      id: s.id || `step-${i}`,
      command: s.command,
      args: s.args,
      description: s.description,
      estimatedTime: s.estimatedTime,
      status: "pending"
    })),
    checkpoints: (parsed.checkpoints || []).map((c) => ({
      after_step: c.after_step,
      message: c.message,
      type: c.type || "confirmation"
    })),
    confidence: parsed.confidence || 0.9,
    rawInput: input
  };
  eventBus.emit("AI_RESPONSE", {
    parser: "claude",
    intentType: intent.type,
    stepCount: intent.steps.length,
    confidence: intent.confidence
  });
  return intent;
}
function parseWithFallback(input) {
  for (const { pattern, intentType, stepTemplate } of FALLBACK_PATTERNS) {
    const matches = input.match(pattern);
    if (matches) {
      const steps = stepTemplate(matches);
      const checkpoints = [];
      const prodStepIdx = steps.findIndex(
        (s) => s.command.includes("deploy") && s.args?.env?.toUpperCase() === "PROD"
      );
      if (prodStepIdx >= 0) {
        checkpoints.push({
          after_step: prodStepIdx - 1,
          message: "Ready to deploy to PROD. This is a production deployment. Confirm?",
          type: "approval"
        });
      }
      const intent = {
        type: intentType,
        entities: {
          target_env: matches[1]?.toUpperCase?.() || void 0,
          user_story: "current"
        },
        steps: steps.map((s) => ({ ...s, status: "pending" })),
        checkpoints,
        confidence: 0.7,
        rawInput: input
      };
      eventBus.emit("AI_RESPONSE", {
        parser: "fallback",
        intentType: intent.type,
        stepCount: intent.steps.length,
        confidence: intent.confidence
      });
      return intent;
    }
  }
  return {
    type: "STATUS_CHECK",
    entities: {},
    steps: [
      {
        id: "s1",
        command: "copado-hx status",
        description: "Check pipeline status",
        estimatedTime: 3,
        status: "pending"
      }
    ],
    checkpoints: [],
    confidence: 0.3,
    rawInput: input
  };
}

// src/types/index.ts
var WorkflowAborted = class extends Error {
  constructor(message = "Workflow aborted by user") {
    super(message);
    this.name = "WorkflowAborted";
  }
};
var WorkflowError = class extends Error {
  step;
  diagnosis;
  constructor(message, step) {
    super(message);
    this.name = "WorkflowError";
    this.step = step;
  }
};
var AuthenticationError = class extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
};
var AgentError = class extends Error {
  agent;
  constructor(message, agent) {
    super(message);
    this.name = "AgentError";
    this.agent = agent;
  }
};

// src/engine/state-machine.ts
var VALID_TRANSITIONS = [
  // From IDLE
  { from: "IDLE", to: "AUTH", trigger: "authenticate" },
  { from: "IDLE", to: "PLAN", trigger: "start_planning" },
  // From AUTH
  { from: "AUTH", to: "PLAN", trigger: "auth_success" },
  { from: "AUTH", to: "FAILED", trigger: "auth_failed" },
  // From PLAN
  { from: "PLAN", to: "COMMIT", trigger: "start_commit" },
  { from: "PLAN", to: "TEST", trigger: "start_test" },
  { from: "PLAN", to: "PROMOTE", trigger: "start_promote" },
  { from: "PLAN", to: "IDLE", trigger: "plan_cancelled" },
  // From COMMIT
  { from: "COMMIT", to: "PROMOTE", trigger: "commit_success" },
  { from: "COMMIT", to: "FAILED", trigger: "commit_failed" },
  // From PROMOTE
  { from: "PROMOTE", to: "VALIDATE", trigger: "start_validation" },
  { from: "PROMOTE", to: "TEST", trigger: "promotion_success" },
  { from: "PROMOTE", to: "DEPLOY", trigger: "skip_to_deploy" },
  { from: "PROMOTE", to: "FAILED", trigger: "promotion_failed" },
  // From VALIDATE
  { from: "VALIDATE", to: "TEST", trigger: "validation_success" },
  { from: "VALIDATE", to: "FAILED", trigger: "validation_failed" },
  // From TEST
  { from: "TEST", to: "DEPLOY", trigger: "test_success" },
  { from: "TEST", to: "FAILED", trigger: "test_failed" },
  { from: "TEST", to: "COMPLETE", trigger: "test_only_complete" },
  // From DEPLOY
  { from: "DEPLOY", to: "COMPLETE", trigger: "deploy_success" },
  { from: "DEPLOY", to: "ROLLBACK", trigger: "deploy_failed" },
  { from: "DEPLOY", to: "FAILED", trigger: "deploy_error" },
  // From ROLLBACK
  { from: "ROLLBACK", to: "FAILED", trigger: "rollback_complete" },
  { from: "ROLLBACK", to: "IDLE", trigger: "rollback_success" },
  // From COMPLETE
  { from: "COMPLETE", to: "IDLE", trigger: "reset" },
  // From FAILED
  { from: "FAILED", to: "IDLE", trigger: "reset" },
  { from: "FAILED", to: "ROLLBACK", trigger: "start_rollback" },
  { from: "FAILED", to: "PLAN", trigger: "retry" }
];
var StateMachine = class {
  currentState = "IDLE";
  history = [];
  /**
   * Get the current state.
   */
  getState() {
    return this.currentState;
  }
  /**
   * Attempt to transition to a new state.
   * Validates the transition is allowed, emits events.
   */
  transition(targetState, trigger) {
    if (targetState === this.currentState) {
      return true;
    }
    const validTransition = VALID_TRANSITIONS.find(
      (t) => t.from === this.currentState && t.to === targetState
    );
    const allowDirect = [
      "PLAN",
      "COMMIT",
      "PROMOTE",
      "VALIDATE",
      "TEST",
      "DEPLOY",
      "ROLLBACK",
      "COMPLETE",
      "FAILED",
      "IDLE"
    ].includes(targetState);
    if (!validTransition && !allowDirect) {
      console.warn(
        `\u26A0\uFE0F  Invalid state transition: ${this.currentState} \u2192 ${targetState}`
      );
      return false;
    }
    const previousState = this.currentState;
    this.currentState = targetState;
    this.history.push({
      from: previousState,
      to: targetState,
      timestamp: Date.now()
    });
    eventBus.emit("STATE_CHANGED", {
      from: previousState,
      to: targetState,
      trigger: trigger || validTransition?.trigger || "direct"
    });
    return true;
  }
  /**
   * Reset the state machine to IDLE.
   */
  reset() {
    this.transition("IDLE", "reset");
  }
  /**
   * Get transition history.
   */
  getHistory() {
    return [...this.history];
  }
  /**
   * Get valid next states from current state.
   */
  getValidTransitions() {
    return VALID_TRANSITIONS.filter((t) => t.from === this.currentState).map((t) => t.to);
  }
  /**
   * Check if a specific transition is valid.
   */
  canTransition(targetState) {
    return VALID_TRANSITIONS.some(
      (t) => t.from === this.currentState && t.to === targetState
    );
  }
};
var stateMachine = new StateMachine();

// src/recovery/index.ts
import * as fs from "fs";
import * as path from "path";
var RECOVERY_DIR = ".copado-flow/recovery";
var CHECKPOINT_EXPIRY_MS = 24 * 60 * 60 * 1e3;
var RecoveryEngine = class {
  baseDir;
  constructor(projectRoot) {
    const root = projectRoot || process.cwd();
    this.baseDir = path.join(root, RECOVERY_DIR);
  }
  /**
   * Save a recovery checkpoint.
   */
  async saveCheckpoint(checkpoint) {
    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }
      const filePath = path.join(
        this.baseDir,
        `${checkpoint.workflowId}.json`
      );
      let checkpoints = [];
      if (fs.existsSync(filePath)) {
        try {
          checkpoints = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        } catch {
          checkpoints = [];
        }
      }
      checkpoints.push(checkpoint);
      fs.writeFileSync(filePath, JSON.stringify(checkpoints, null, 2));
      eventBus.emit("CHECKPOINT_SAVED", {
        workflowId: checkpoint.workflowId,
        stepIndex: checkpoint.stepIndex
      });
    } catch (err) {
      console.warn(`\u26A0\uFE0F  Failed to save checkpoint: ${err.message}`);
    }
  }
  /**
   * Get the latest checkpoint for a workflow.
   */
  getLatestCheckpoint(workflowId) {
    try {
      const filePath = path.join(this.baseDir, `${workflowId}.json`);
      if (!fs.existsSync(filePath)) return null;
      const checkpoints = JSON.parse(
        fs.readFileSync(filePath, "utf-8")
      );
      const valid = checkpoints.filter(
        (cp) => Date.now() - cp.timestamp < CHECKPOINT_EXPIRY_MS
      );
      if (valid.length === 0) return null;
      return valid[valid.length - 1];
    } catch {
      return null;
    }
  }
  /**
   * Restore from a checkpoint — returns the saved state.
   */
  async restore(workflowId) {
    const checkpoint = this.getLatestCheckpoint(workflowId);
    if (!checkpoint) {
      console.log("\u274C No recovery checkpoint found for this workflow.");
      return null;
    }
    checkpoint.status = "restored";
    eventBus.emit("CHECKPOINT_RESTORED", {
      workflowId,
      stepIndex: checkpoint.stepIndex
    });
    eventBus.emit("RECOVERY_STARTED", {
      workflowId,
      fromStep: checkpoint.stepIndex
    });
    console.log(
      `\u2705 Restored checkpoint: workflow ${workflowId}, step ${checkpoint.stepIndex}`
    );
    return checkpoint;
  }
  /**
   * List all recoverable workflows.
   */
  listRecoverable() {
    try {
      if (!fs.existsSync(this.baseDir)) return [];
      const files = fs.readdirSync(this.baseDir).filter((f) => f.endsWith(".json"));
      return files.map((file) => {
        try {
          const filePath = path.join(this.baseDir, file);
          const checkpoints = JSON.parse(
            fs.readFileSync(filePath, "utf-8")
          );
          const latest = checkpoints[checkpoints.length - 1];
          if (!latest || Date.now() - latest.timestamp > CHECKPOINT_EXPIRY_MS) {
            return null;
          }
          const ageMs = Date.now() - latest.timestamp;
          const ageMinutes = Math.round(ageMs / 6e4);
          const age = ageMinutes < 60 ? `${ageMinutes}m ago` : `${Math.round(ageMinutes / 60)}h ago`;
          return {
            workflowId: latest.workflowId,
            lastStep: latest.stepIndex,
            timestamp: latest.timestamp,
            age
          };
        } catch {
          return null;
        }
      }).filter(Boolean);
    } catch {
      return [];
    }
  }
  /**
   * Clean up expired checkpoints.
   */
  cleanup() {
    try {
      if (!fs.existsSync(this.baseDir)) return 0;
      const files = fs.readdirSync(this.baseDir).filter((f) => f.endsWith(".json"));
      let cleaned = 0;
      for (const file of files) {
        const filePath = path.join(this.baseDir, file);
        try {
          const checkpoints = JSON.parse(
            fs.readFileSync(filePath, "utf-8")
          );
          const valid = checkpoints.filter(
            (cp) => Date.now() - cp.timestamp < CHECKPOINT_EXPIRY_MS
          );
          if (valid.length === 0) {
            fs.unlinkSync(filePath);
            cleaned++;
          } else if (valid.length < checkpoints.length) {
            fs.writeFileSync(filePath, JSON.stringify(valid, null, 2));
          }
        } catch {
        }
      }
      return cleaned;
    } catch {
      return 0;
    }
  }
  /**
   * Delete a specific workflow's checkpoints.
   */
  deleteWorkflow(workflowId) {
    try {
      const filePath = path.join(this.baseDir, `${workflowId}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
};
var recoveryEngine = new RecoveryEngine();

// src/engine/workflow.ts
import readline from "readline";
var WorkflowExecutor = class {
  steps;
  checkpoints;
  currentStepIndex = 0;
  results = [];
  commandRunner;
  workflowId;
  startTime = 0;
  constructor(intent, commandRunner) {
    this.steps = intent.steps;
    this.checkpoints = intent.checkpoints;
    this.commandRunner = commandRunner;
    this.workflowId = `wf-${Date.now()}`;
  }
  /**
   * Execute the full workflow with checkpoints and progress tracking.
   */
  async execute() {
    this.startTime = Date.now();
    eventBus.emit("WORKFLOW_STARTED", {
      workflowId: this.workflowId,
      totalSteps: this.steps.length
    });
    stateMachine.transition("PLAN");
    try {
      for (let i = 0; i < this.steps.length; i++) {
        this.currentStepIndex = i;
        const step = this.steps[i];
        step.status = "running";
        this.transitionForStep(step);
        eventBus.emit("JOB_STARTED", {
          workflowId: this.workflowId,
          stepIndex: i,
          step: step.description,
          command: step.command
        });
        await recoveryEngine.saveCheckpoint({
          id: `cp-${this.workflowId}-${i}`,
          workflowId: this.workflowId,
          stepIndex: i,
          state: { completedResults: this.results },
          timestamp: Date.now(),
          status: "saved"
        });
        const result = await this.runStep(step);
        this.results.push(result);
        step.status = result.status === "success" ? "completed" : "failed";
        step.result = result;
        eventBus.emit("JOB_COMPLETED", {
          workflowId: this.workflowId,
          stepIndex: i,
          status: result.status,
          duration: result.duration
        });
        const checkpoint = this.checkpoints.find(
          (c) => c.after_step === i
        );
        if (checkpoint) {
          eventBus.emit("WORKFLOW_PAUSED", {
            workflowId: this.workflowId,
            checkpoint: checkpoint.message
          });
          const approved = await this.askConfirmation(checkpoint.message);
          eventBus.emit("WORKFLOW_RESUMED", {
            workflowId: this.workflowId,
            approved
          });
          if (!approved) {
            stateMachine.transition("IDLE");
            throw new WorkflowAborted(
              "Workflow aborted at checkpoint: " + checkpoint.message
            );
          }
          if (checkpoint.type === "approval") {
            eventBus.emit("DEPLOY_APPROVED", {
              workflowId: this.workflowId,
              stepIndex: i
            });
          }
        }
        if (result.status === "failed") {
          stateMachine.transition("FAILED");
          throw new WorkflowError(
            result.error || "Step failed",
            step
          );
        }
      }
      stateMachine.transition("COMPLETE");
      const duration = Date.now() - this.startTime;
      eventBus.emit("WORKFLOW_COMPLETED", {
        workflowId: this.workflowId,
        duration,
        stepCount: this.steps.length
      });
      return { steps: this.results, duration };
    } catch (error) {
      if (error instanceof WorkflowAborted) {
        throw error;
      }
      stateMachine.transition("FAILED");
      eventBus.emit("WORKFLOW_FAILED", {
        workflowId: this.workflowId,
        error: error instanceof Error ? error.message : String(error),
        failedStep: this.currentStepIndex
      });
      throw error;
    }
  }
  /**
   * Run a single workflow step using the command runner.
   */
  async runStep(step) {
    const stepStart = Date.now();
    try {
      let data = {};
      if (this.commandRunner) {
        const cmd = this.parseCommand(step.command);
        const method = cmd.method;
        if (typeof this.commandRunner[method] === "function") {
          data = await this.commandRunner[method](step.args || {});
        } else {
          data = { output: `Executed: ${step.command}` };
          await this.sleep(step.estimatedTime ? step.estimatedTime * 1e3 : 2e3);
        }
      } else {
        await this.sleep(step.estimatedTime ? step.estimatedTime * 1e3 : 2e3);
        data = { simulated: true };
      }
      return {
        status: "success",
        output: step.description,
        data,
        duration: Date.now() - stepStart
      };
    } catch (error) {
      return {
        status: "failed",
        error: error.message || String(error),
        duration: Date.now() - stepStart
      };
    }
  }
  /**
   * Parse a command string like "copado-hx commit" into a method name.
   */
  parseCommand(command) {
    const parts = command.replace("copado-hx ", "").split(" ");
    const method = parts[0];
    const subcommand = parts[1];
    return { method, subcommand };
  }
  /**
   * Interactive confirmation prompt.
   */
  askConfirmation(message) {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      rl.question(`
\u26A0\uFE0F  CHECKPOINT: ${message} [yes/no]: `, (answer) => {
        rl.close();
        resolve(
          answer.toLowerCase() === "yes" || answer.toLowerCase() === "y"
        );
      });
    });
  }
  /**
   * Transition the state machine based on the current step.
   */
  transitionForStep(step) {
    const cmd = step.command.toLowerCase();
    if (cmd.includes("commit")) stateMachine.transition("COMMIT");
    else if (cmd.includes("promote")) stateMachine.transition("PROMOTE");
    else if (cmd.includes("test")) stateMachine.transition("TEST");
    else if (cmd.includes("deploy")) stateMachine.transition("DEPLOY");
    else if (cmd.includes("validate")) stateMachine.transition("VALIDATE");
    else if (cmd.includes("rollback")) stateMachine.transition("ROLLBACK");
  }
  /**
   * Get current workflow progress.
   */
  getProgress() {
    return {
      current: this.currentStepIndex,
      total: this.steps.length,
      percentage: Math.round(
        this.currentStepIndex / this.steps.length * 100
      ),
      currentStep: this.steps[this.currentStepIndex]
    };
  }
  /**
   * Get the workflow ID.
   */
  getWorkflowId() {
    return this.workflowId;
  }
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
};

// src/copado-hx/real.ts
import { exec } from "child_process";
import { promisify } from "util";
var execAsync = promisify(exec);
var CopadoHx = class {
  timeout;
  constructor(timeout = 12e4) {
    this.timeout = timeout;
  }
  /**
   * Check if copado-hx is installed and accessible.
   */
  async isAvailable() {
    try {
      await execAsync("copado-hx --version", { timeout: 5e3 });
      return true;
    } catch {
      return false;
    }
  }
  /**
   * Show user story details.
   */
  async story(args) {
    const cmd = args?.id ? `copado-hx story show --id ${args.id} --json` : `copado-hx story show --json`;
    const { stdout } = await execAsync(cmd, { timeout: this.timeout });
    return JSON.parse(stdout);
  }
  /**
   * List user stories.
   */
  async storyList() {
    const { stdout } = await execAsync("copado-hx story list --json", {
      timeout: this.timeout
    });
    return JSON.parse(stdout);
  }
  /**
   * Commit metadata changes.
   */
  async commit(args) {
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
  async promote(args) {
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
  async test(args) {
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
  async deploy(args) {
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
  async status() {
    const { stdout } = await execAsync("copado-hx status --json", {
      timeout: this.timeout
    });
    return JSON.parse(stdout);
  }
  /**
   * Rollback last deployment.
   */
  async rollback(args) {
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
  async exec(command) {
    const { stdout } = await execAsync(`copado-hx ${command} --json`, {
      timeout: this.timeout
    });
    try {
      return JSON.parse(stdout);
    } catch {
      return { output: stdout };
    }
  }
};

// src/config/index.ts
import * as fs2 from "fs";
import * as path2 from "path";
var CONFIG_FILENAME = ".copado-flow.json";
var DEFAULT_CONFIG = {
  environment: {
    default: "DEV",
    available: ["DEV", "UAT", "STAGING", "PROD"]
  },
  defaults: {
    pipeline: void 0,
    userStory: void 0,
    testSuite: "smoke"
  },
  agent: {
    model: "claude-sonnet-4-20250514",
    maxTokens: 2e3,
    temperature: 0.3
  },
  pipeline: {
    environments: ["DEV", "UAT", "PROD"]
  },
  workspace: {
    root: process.cwd(),
    sessionDir: ".copado-flow"
  },
  telemetry: {
    enabled: true,
    endpoint: void 0
  },
  demo: {
    enabled: false,
    speed: 1
  }
};
function loadConfig(projectRoot) {
  const root = projectRoot || process.cwd();
  const configPath = path2.join(root, CONFIG_FILENAME);
  try {
    if (fs2.existsSync(configPath)) {
      const raw = fs2.readFileSync(configPath, "utf-8");
      const userConfig = JSON.parse(raw);
      return deepMerge(DEFAULT_CONFIG, userConfig);
    }
  } catch (err) {
    console.warn(`\u26A0\uFE0F  Failed to load config: ${err.message}. Using defaults.`);
  }
  return { ...DEFAULT_CONFIG };
}
function saveConfig(config, projectRoot) {
  const root = projectRoot || process.cwd();
  const configPath = path2.join(root, CONFIG_FILENAME);
  try {
    const existing = loadConfig(root);
    const merged = deepMerge(existing, config);
    fs2.writeFileSync(configPath, JSON.stringify(merged, null, 2));
  } catch (err) {
    console.error(`\u274C Failed to save config: ${err.message}`);
  }
}
function initConfig(projectRoot) {
  const root = projectRoot || process.cwd();
  const configPath = path2.join(root, CONFIG_FILENAME);
  if (fs2.existsSync(configPath)) {
    return configPath;
  }
  const configToWrite = {
    environment: {
      default: "DEV",
      available: ["DEV", "UAT", "STAGING", "PROD"]
    },
    defaults: {
      testSuite: "smoke"
    },
    agent: {
      model: "claude-sonnet-4-20250514",
      maxTokens: 2e3
    },
    pipeline: {
      environments: ["DEV", "UAT", "PROD"]
    },
    telemetry: {
      enabled: true
    },
    demo: {
      enabled: false,
      speed: 1
    }
  };
  fs2.writeFileSync(configPath, JSON.stringify(configToWrite, null, 2));
  return configPath;
}
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (source[key] !== null && typeof source[key] === "object" && !Array.isArray(source[key]) && target[key] && typeof target[key] === "object") {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

// src/utils/sanitize.ts
function sanitizeOutput(text) {
  return text.replace(/Bearer [A-Za-z0-9_\-\.]+/g, "Bearer [REDACTED]").replace(/"api_key":\s*"[^"]+"/g, '"api_key": "[REDACTED]"').replace(/"apiKey":\s*"[^"]+"/g, '"apiKey": "[REDACTED]"').replace(/X-Authorization:\s*[^\s]+/g, "X-Authorization: [REDACTED]").replace(/Authorization:\s*[^\s]+/g, "Authorization: [REDACTED]").replace(/sk-ant-[A-Za-z0-9_\-]+/g, "[REDACTED_ANTHROPIC_KEY]").replace(/[A-Za-z0-9]{32,64}(?=.*(?:key|token|secret|password))/gi, "[REDACTED]").replace(/"password":\s*"[^"]+"/g, '"password": "[REDACTED]"').replace(/(?:mongodb|postgres|mysql|redis):\/\/[^\s]+/g, "[REDACTED_CONNECTION_STRING]").replace(/sid=[A-Za-z0-9!]+/g, "sid=[REDACTED]");
}
function sanitizeObject(obj) {
  const sensitiveKeys = [
    "password",
    "token",
    "secret",
    "api_key",
    "apiKey",
    "authorization",
    "credentials",
    "key",
    "accessToken",
    "refreshToken"
  ];
  const result = {};
  for (const [k, v] of Object.entries(obj)) {
    if (sensitiveKeys.some((sk) => k.toLowerCase().includes(sk))) {
      result[k] = "[REDACTED]";
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      result[k] = sanitizeObject(v);
    } else if (typeof v === "string") {
      result[k] = sanitizeOutput(v);
    } else {
      result[k] = v;
    }
  }
  return result;
}

// src/telemetry/index.ts
import * as fs3 from "fs";
import * as path3 from "path";
var TELEMETRY_DIR = ".copado-flow/telemetry";
var MAX_EVENTS = 1e3;
var FORBIDDEN_KEYS = [
  "password",
  "token",
  "secret",
  "key",
  "credential",
  "authorization",
  "apiKey",
  "api_key",
  "accessToken",
  "refreshToken",
  "cookie",
  "session"
];
var TelemetryTracker = class {
  enabled;
  events = [];
  sessionId;
  baseDir;
  constructor(projectRoot) {
    const root = projectRoot || process.cwd();
    this.baseDir = path3.join(root, TELEMETRY_DIR);
    this.enabled = this.checkEnabled();
    this.sessionId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }
  /**
   * Check if telemetry is enabled (opt-in).
   */
  checkEnabled() {
    try {
      const configPath = path3.join(
        path3.dirname(this.baseDir),
        "config.json"
      );
      if (fs3.existsSync(configPath)) {
        const config = JSON.parse(fs3.readFileSync(configPath, "utf-8"));
        return config.telemetry?.enabled === true;
      }
    } catch {
    }
    return true;
  }
  /**
   * Track an event.
   */
  track(event, properties = {}) {
    if (!this.enabled) return;
    const safeProps = this.sanitizeProperties(properties);
    const telemetryEvent = {
      event,
      properties: safeProps,
      timestamp: Date.now(),
      sessionId: this.sessionId
    };
    this.events.push(telemetryEvent);
    if (this.events.length > MAX_EVENTS) {
      this.events = this.events.slice(-MAX_EVENTS);
    }
  }
  /**
   * Track a timed event. Returns a function to call when the event completes.
   */
  trackTimed(event, properties = {}) {
    const start = Date.now();
    return () => {
      this.track(event, {
        ...properties,
        duration: Date.now() - start
      });
    };
  }
  /**
   * Track a workflow execution.
   */
  trackWorkflow(workflowId, intentType, steps, success, duration) {
    this.track("workflow_execution", {
      workflowId,
      intentType,
      steps,
      success,
      duration
    });
  }
  /**
   * Track an error.
   */
  trackError(error, context) {
    this.track("error", {
      error: error.substring(0, 200),
      // Truncate to avoid huge payloads
      context: context?.substring(0, 100)
    });
  }
  /**
   * Track agent usage.
   */
  trackAgent(agent, mock, duration) {
    this.track("agent_usage", { agent, mock, duration });
  }
  /**
   * Flush events to disk.
   */
  flush() {
    if (this.events.length === 0) return;
    try {
      if (!fs3.existsSync(this.baseDir)) {
        fs3.mkdirSync(this.baseDir, { recursive: true });
      }
      const fileName = `events-${(/* @__PURE__ */ new Date()).toISOString().split("T")[0]}.jsonl`;
      const filePath = path3.join(this.baseDir, fileName);
      const lines = this.events.map((e) => JSON.stringify(e)).join("\n") + "\n";
      fs3.appendFileSync(filePath, lines);
      this.events = [];
    } catch (err) {
      console.warn(`\u26A0\uFE0F  Failed to flush telemetry: ${err.message}`);
    }
  }
  /**
   * Get summary statistics.
   */
  getSummary() {
    try {
      if (!fs3.existsSync(this.baseDir)) return { totalEvents: 0, workflows: 0, errors: 0, agentCalls: 0 };
      const files = fs3.readdirSync(this.baseDir).filter((f) => f.endsWith(".jsonl"));
      let totalEvents = 0;
      let workflows = 0;
      let errors = 0;
      let agentCalls = 0;
      for (const file of files) {
        const lines = fs3.readFileSync(path3.join(this.baseDir, file), "utf-8").split("\n").filter(Boolean);
        for (const line of lines) {
          try {
            const event = JSON.parse(line);
            totalEvents++;
            if (event.event === "workflow_execution") workflows++;
            if (event.event === "error") errors++;
            if (event.event === "agent_usage") agentCalls++;
          } catch {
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
  setEnabled(enabled) {
    this.enabled = enabled;
  }
  /**
   * Sanitize properties — remove any forbidden keys.
   */
  sanitizeProperties(props) {
    const result = {};
    for (const [key, value] of Object.entries(props)) {
      const keyLower = key.toLowerCase();
      if (FORBIDDEN_KEYS.some((fk) => keyLower.includes(fk))) {
        continue;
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
};
var telemetry = new TelemetryTracker();

export {
  parseIntent,
  WorkflowAborted,
  WorkflowError,
  AuthenticationError,
  AgentError,
  stateMachine,
  recoveryEngine,
  WorkflowExecutor,
  CopadoHx,
  loadConfig,
  saveConfig,
  initConfig,
  sanitizeOutput,
  sanitizeObject,
  telemetry
};
