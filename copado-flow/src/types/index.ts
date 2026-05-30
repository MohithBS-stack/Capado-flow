// ─────────────────────────────────────────────
// copado-flow — Core Type Definitions
// ─────────────────────────────────────────────

// ── Intent Types ──

export type IntentType =
  | "DEPLOY_WORKFLOW"
  | "DEBUG"
  | "TEST"
  | "STATUS_CHECK"
  | "STORY_MANAGEMENT"
  | "CODE_GEN"
  | "CONTEXT_MANAGEMENT"
  | "DEMO";

export interface Intent {
  type: IntentType;
  entities: Record<string, any>;
  steps: WorkflowStep[];
  checkpoints: Checkpoint[];
  confidence?: number;
  rawInput?: string;
}

// ── Workflow Types ──

export interface WorkflowStep {
  id: string;
  command: string;
  args?: Record<string, any>;
  description: string;
  estimatedTime?: number; // seconds
  status?: StepStatus;
  result?: StepResult;
  retryCount?: number;
  maxRetries?: number;
}

export type StepStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export interface StepResult {
  status: "success" | "failed" | "skipped";
  output?: string;
  error?: string;
  data?: Record<string, any>;
  duration?: number; // ms
}

export interface Checkpoint {
  after_step: number;
  message: string;
  type: "approval" | "confirmation";
  required?: boolean;
}

// ── Pipeline Types ──

export interface Pipeline {
  id: string;
  name?: string;
  environments: Environment[];
  currentEnv: string;
  status: PipelineStatus;
  onUpdate?: (callback: (status: PipelineStatus) => void) => () => void;
}

export interface PipelineStatus {
  dev: EnvironmentStatus;
  uat: EnvironmentStatus;
  prod: EnvironmentStatus;
  currentStep: string;
  progress?: number;
  activities: Activity[];
}

export type EnvironmentStatus = "pending" | "in_progress" | "completed" | "failed";

export interface Environment {
  name: string;
  status: EnvironmentStatus;
  lastDeployment?: Deployment;
  org?: string;
}

export interface Deployment {
  id: string;
  status: EnvironmentStatus;
  timestamp: number;
  components: string[];
  commitId?: string;
}

export interface Activity {
  message: string;
  timestamp: number;
  type: "info" | "success" | "error" | "warning";
}

// ── Session Types ──

export interface Session {
  userStoryId?: string;
  pipelineId?: string;
  currentEnv?: string;
  lastCommand?: string;
  recentCommands?: string[];
  timestamp: number;
  orgAlias?: string;
}

// ── Agent Types ──

export type AgentType = "build" | "test" | "release" | "plan" | "operate";

export interface AgentResponse {
  agent: AgentType;
  message: string;
  suggestions?: string[];
  confidence?: number;
  dialogueId?: string;
}

export interface AgentDialogue {
  id: string;
  agent: AgentType;
  messages: AgentMessage[];
  startedAt: number;
  status: "active" | "closed";
}

export interface AgentMessage {
  role: "user" | "agent";
  content: string;
  timestamp: number;
}

// ── Command Result Types ──

export interface CommitArgs {
  message: string;
  userStoryId?: string;
  files?: string[];
}

export interface CommitResult {
  status: "success" | "failed";
  commitId: string;
  filesCommitted: string[];
  message?: string;
}

export interface PromoteArgs {
  userStoryId?: string;
  env: string;
  validateOnly?: boolean;
}

export interface PromoteResult {
  status: "success" | "in_progress" | "failed";
  promotionId: string;
  jobExecutionId: string;
}

export interface TestArgs {
  suite?: string;
  classes?: string[];
  projectId?: string;
}

export interface TestResult {
  status: "success" | "failed";
  totalTests: number;
  passed: number;
  failed: number;
  coverage?: number;
  details: TestDetail[];
}

export interface TestDetail {
  name: string;
  status: "passed" | "failed" | "skipped";
  duration?: number;
  error?: string;
}

export interface DeployArgs {
  env: string;
  userStoryId?: string;
  validateOnly?: boolean;
}

export interface DeployResult {
  status: "success" | "failed";
  deploymentId: string;
  components: string[];
  duration?: number;
}

export interface JobStatus {
  status: "queued" | "in_progress" | "completed" | "failed";
  progress: number;
  message?: string;
  result?: any;
}

// ── Config Types ──

export interface CopadoFlowConfig {
  environment?: {
    default?: string;
    available?: string[];
  };
  defaults?: {
    pipeline?: string;
    userStory?: string;
    testSuite?: string;
  };
  agent?: {
    model?: string;
    maxTokens?: number;
    temperature?: number;
  };
  pipeline?: {
    id?: string;
    name?: string;
    environments?: string[];
  };
  workspace?: {
    root?: string;
    sessionDir?: string;
  };
  telemetry?: {
    enabled?: boolean;
    endpoint?: string;
  };
  demo?: {
    enabled?: boolean;
    speed?: number; // multiplier for delays
  };
}

// ── Error Types ──

export class WorkflowAborted extends Error {
  constructor(message = "Workflow aborted by user") {
    super(message);
    this.name = "WorkflowAborted";
  }
}

export class WorkflowError extends Error {
  public step?: WorkflowStep;
  public diagnosis?: string;

  constructor(message: string, step?: WorkflowStep) {
    super(message);
    this.name = "WorkflowError";
    this.step = step;
  }
}

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class AgentError extends Error {
  public agent?: AgentType;

  constructor(message: string, agent?: AgentType) {
    super(message);
    this.name = "AgentError";
    this.agent = agent;
  }
}

// ── Telemetry Types ──

export interface TelemetryEvent {
  event: string;
  properties: Record<string, any>;
  timestamp: number;
  sessionId: string;
  duration?: number;
}

// ── Recovery Types ──

export interface RecoveryCheckpoint {
  id: string;
  workflowId: string;
  stepIndex: number;
  state: Record<string, any>;
  timestamp: number;
  status: "saved" | "restored" | "expired";
}

// ── State Machine Types ──

export type WorkflowState =
  | "IDLE"
  | "AUTH"
  | "PLAN"
  | "COMMIT"
  | "PROMOTE"
  | "VALIDATE"
  | "TEST"
  | "DEPLOY"
  | "ROLLBACK"
  | "COMPLETE"
  | "FAILED";

export interface StateTransition {
  from: WorkflowState;
  to: WorkflowState;
  trigger: string;
  guard?: () => boolean;
}

// ── Event Types ──

export type EventType =
  | "JOB_STARTED"
  | "JOB_COMPLETED"
  | "TEST_STARTED"
  | "TEST_FAILED"
  | "TEST_PASSED"
  | "PROMOTION_STARTED"
  | "PROMOTION_COMPLETED"
  | "DEPLOY_APPROVED"
  | "DEPLOY_COMPLETED"
  | "DEPLOY_FAILED"
  | "AI_RESPONSE"
  | "WORKFLOW_PAUSED"
  | "WORKFLOW_RESUMED"
  | "WORKFLOW_STARTED"
  | "WORKFLOW_COMPLETED"
  | "WORKFLOW_FAILED"
  | "ERROR_DETECTED"
  | "RECOVERY_STARTED"
  | "RECOVERY_COMPLETED"
  | "STATE_CHANGED"
  | "CHECKPOINT_SAVED"
  | "CHECKPOINT_RESTORED";

export interface FlowEvent {
  type: EventType;
  payload: Record<string, any>;
  timestamp: number;
  source?: string;
}

// ── Domain Model Types ──

export interface UserStory {
  id: string;
  name: string;
  status: "Draft" | "In Progress" | "Ready to Promote" | "Deployed";
  environment: string;
  components: string[];
  pipelineId?: string;
  description?: string;
}

export interface ReleaseNote {
  userStory: string;
  date: string;
  components: string[];
  testResults: string;
  environment: string;
  commitId?: string;
}
