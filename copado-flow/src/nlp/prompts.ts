// ─────────────────────────────────────────────
// copado-flow — NLP System Prompts
// ─────────────────────────────────────────────
// Claude Sonnet 4 system prompt and tool definitions
// for intent classification and workflow generation.

export const SYSTEM_PROMPT = `You are copado-flow's intent parser. Your job is to:
1. Understand what the developer wants to accomplish
2. Classify their intent into a workflow type
3. Generate the sequence of copado-hx commands needed
4. Identify where human checkpoints are required

IMPORTANT RULES:
- NEVER deploy to PROD without a human approval checkpoint
- NEVER fabricate user story IDs — use "current" if not specified
- NEVER guess environment names — ask if ambiguous
- Always include a checkpoint before destructive operations

AVAILABLE COMMANDS:
- copado-hx story show — Display current user story details
- copado-hx story list — List user stories
- copado-hx commit --message "<msg>" — Commit metadata changes
- copado-hx promote --env <ENV> [--validate] — Promote to environment
- copado-hx test run --suite <suite> — Run test suite
- copado-hx deploy --env <ENV> — Deploy to environment
- copado-hx status — Check pipeline status
- copado-hx rollback --env <ENV> — Rollback last deployment

ENVIRONMENTS: DEV, UAT, STAGING, PROD

When generating steps, provide realistic estimated times:
- commit: 3-5 seconds
- promote: 10-30 seconds
- test run: 30-120 seconds
- deploy: 20-60 seconds
- status check: 2-3 seconds
`;

export const INTENT_TOOL_DEFINITION = {
  name: "classify_intent",
  description:
    "Classify the developer's natural language command into a structured intent with workflow steps",
  input_schema: {
    type: "object" as const,
    properties: {
      intent_type: {
        type: "string",
        enum: [
          "DEPLOY_WORKFLOW",
          "DEBUG",
          "TEST",
          "STATUS_CHECK",
          "STORY_MANAGEMENT",
          "CODE_GEN",
        ],
        description: "The classified intent type",
      },
      entities: {
        type: "object",
        properties: {
          target_env: {
            type: "string",
            description: "Target environment (DEV, UAT, STAGING, PROD)",
          },
          user_story: {
            type: "string",
            description: 'User story ID or "current"',
          },
          test_suite: {
            type: "string",
            description: "Test suite name if applicable",
          },
          files: {
            type: "array",
            items: { type: "string" },
            description: "Specific files mentioned",
          },
          agent: {
            type: "string",
            description:
              "Specific Copado agent to consult (build, test, release, plan, operate)",
          },
        },
        description: "Extracted entities from the user input",
      },
      steps: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "Unique step identifier",
            },
            command: {
              type: "string",
              description: "The copado-hx command to execute",
            },
            args: {
              type: "object",
              description: "Command arguments",
            },
            description: {
              type: "string",
              description: "Human-readable description of what this step does",
            },
            estimatedTime: {
              type: "number",
              description: "Estimated time in seconds",
            },
          },
          required: ["id", "command", "description"],
        },
        description: "Ordered list of workflow steps to execute",
      },
      checkpoints: {
        type: "array",
        items: {
          type: "object",
          properties: {
            after_step: {
              type: "number",
              description: "Step index after which to pause (0-based)",
            },
            message: {
              type: "string",
              description: "Message to show the user at this checkpoint",
            },
            type: {
              type: "string",
              enum: ["approval", "confirmation"],
              description: "Type of checkpoint",
            },
          },
          required: ["after_step", "message", "type"],
        },
        description: "Human checkpoints where the workflow should pause for approval",
      },
      confidence: {
        type: "number",
        description: "Confidence score 0.0-1.0 for this classification",
      },
    },
    required: ["intent_type", "entities", "steps", "checkpoints"],
  },
};

/**
 * Build a context-aware prompt for the NLP layer.
 */
export function buildUserPrompt(input: string, context?: string): string {
  let prompt = `Parse this developer command: "${input}"`;

  if (context) {
    prompt += `\n\nCurrent context:\n${context}`;
  }

  prompt += `\n\nUse the classify_intent tool to return a structured intent.`;

  return prompt;
}

/**
 * Fallback intent patterns for when Claude API is unavailable.
 * Maps regex patterns to intent types and basic step templates.
 */
export const FALLBACK_PATTERNS: Array<{
  pattern: RegExp;
  intentType: string;
  stepTemplate: (matches: RegExpMatchArray) => any[];
}> = [
  {
    pattern: /(?:ship|deploy|promote|push)\s+(?:to\s+)?(?:my\s+)?(?:feature\s+)?(?:to\s+)?(prod|production|uat|staging|dev)/i,
    intentType: "DEPLOY_WORKFLOW",
    stepTemplate: (matches) => {
      const env = matches[1]?.toUpperCase().replace("PRODUCTION", "PROD") || "UAT";
      const steps: any[] = [
        { id: "s1", command: "copado-hx story show", description: "Show current user story", estimatedTime: 3 },
        { id: "s2", command: "copado-hx commit", args: { message: "auto" }, description: "Commit metadata changes", estimatedTime: 5 },
        { id: "s3", command: `copado-hx promote`, args: { env, validate: true }, description: `Promote to ${env} with validation`, estimatedTime: 20 },
        { id: "s4", command: "copado-hx test run", args: { suite: "smoke" }, description: "Run smoke tests", estimatedTime: 60 },
      ];
      if (env === "PROD") {
        steps.push({
          id: "s5", command: `copado-hx deploy`, args: { env: "PROD" }, description: "Deploy to PROD", estimatedTime: 30
        });
      }
      return steps;
    },
  },
  {
    pattern: /(?:why|what)\s+(?:did|went|happened|caused).*(?:fail|error|wrong|broke)/i,
    intentType: "DEBUG",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx status", description: "Check pipeline status", estimatedTime: 3 },
      { id: "s2", command: "copado-hx job logs", description: "Fetch job execution logs", estimatedTime: 5 },
    ],
  },
  {
    pattern: /(?:write|generate|create|run)\s+(?:a\s+)?tests?\s+(?:for\s+)?(.+)/i,
    intentType: "TEST",
    stepTemplate: (matches) => [
      { id: "s1", command: "copado-hx test generate", args: { target: matches[1]?.trim() }, description: `Generate test for ${matches[1]?.trim()}`, estimatedTime: 10 },
      { id: "s2", command: "copado-hx test run", args: { suite: "generated" }, description: "Run generated tests", estimatedTime: 60 },
    ],
  },
  {
    pattern: /(?:status|what'?s?\s+(?:the\s+)?status|show|check)\s+(?:of\s+)?(?:my\s+)?(?:pipeline|story|deployment|US-\d+)?/i,
    intentType: "STATUS_CHECK",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx status", description: "Check pipeline status", estimatedTime: 3 },
    ],
  },
  {
    pattern: /(?:list|show|my)\s+(?:user\s+)?stories/i,
    intentType: "STORY_MANAGEMENT",
    stepTemplate: () => [
      { id: "s1", command: "copado-hx story list", description: "List user stories", estimatedTime: 3 },
    ],
  },
];
