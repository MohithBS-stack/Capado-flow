// ─────────────────────────────────────────────
// copado-flow — Workflow Engine
// ─────────────────────────────────────────────
// Sequential step execution with checkpoints,
// progress tracking, and error delegation.

import {
  WorkflowStep,
  Checkpoint,
  StepResult,
  Intent,
  WorkflowAborted,
  WorkflowError,
} from "../types";
import { eventBus } from "../core/events";
import { stateMachine } from "./state-machine";
import { recoveryEngine } from "../recovery";
import readline from "readline";

export class WorkflowExecutor {
  private steps: WorkflowStep[];
  private checkpoints: Checkpoint[];
  private currentStepIndex: number = 0;
  private results: StepResult[] = [];
  private commandRunner: any;
  private workflowId: string;
  private startTime: number = 0;

  constructor(intent: Intent, commandRunner?: any) {
    this.steps = intent.steps;
    this.checkpoints = intent.checkpoints;
    this.commandRunner = commandRunner;
    this.workflowId = `wf-${Date.now()}`;
  }

  /**
   * Execute the full workflow with checkpoints and progress tracking.
   */
  async execute(): Promise<{ steps: StepResult[]; duration: number }> {
    this.startTime = Date.now();

    eventBus.emit("WORKFLOW_STARTED", {
      workflowId: this.workflowId,
      totalSteps: this.steps.length,
    });

    stateMachine.transition("PLAN");

    try {
      for (let i = 0; i < this.steps.length; i++) {
        this.currentStepIndex = i;
        const step = this.steps[i];

        // Update step status
        step.status = "running";

        // Transition state machine based on step command
        this.transitionForStep(step);

        eventBus.emit("JOB_STARTED", {
          workflowId: this.workflowId,
          stepIndex: i,
          step: step.description,
          command: step.command,
        });

        // Save checkpoint for recovery
        await recoveryEngine.saveCheckpoint({
          id: `cp-${this.workflowId}-${i}`,
          workflowId: this.workflowId,
          stepIndex: i,
          state: { completedResults: this.results },
          timestamp: Date.now(),
          status: "saved",
        });

        // Execute step
        const result = await this.runStep(step);
        this.results.push(result);

        // Update step status
        step.status = result.status === "success" ? "completed" : "failed";
        step.result = result;

        eventBus.emit("JOB_COMPLETED", {
          workflowId: this.workflowId,
          stepIndex: i,
          status: result.status,
          duration: result.duration,
        });

        // Check for checkpoint after this step
        const checkpoint = this.checkpoints.find(
          (c) => c.after_step === i
        );
        if (checkpoint) {
          eventBus.emit("WORKFLOW_PAUSED", {
            workflowId: this.workflowId,
            checkpoint: checkpoint.message,
          });

          const approved = await this.askConfirmation(checkpoint.message);

          eventBus.emit("WORKFLOW_RESUMED", {
            workflowId: this.workflowId,
            approved,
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
              stepIndex: i,
            });
          }
        }

        // Handle failures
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
        stepCount: this.steps.length,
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
        failedStep: this.currentStepIndex,
      });

      throw error;
    }
  }

  /**
   * Run a single workflow step using the command runner.
   */
  private async runStep(step: WorkflowStep): Promise<StepResult> {
    const stepStart = Date.now();

    try {
      let data: any = {};

      if (this.commandRunner) {
        // Use the command runner (mock or real)
        const cmd = this.parseCommand(step.command);
        const method = cmd.method;

        if (typeof this.commandRunner[method] === "function") {
          data = await this.commandRunner[method](step.args || {});
        } else {
          // Generic execution
          data = { output: `Executed: ${step.command}` };
          await this.sleep(step.estimatedTime ? step.estimatedTime * 1000 : 2000);
        }
      } else {
        // No command runner — simulate
        await this.sleep(step.estimatedTime ? step.estimatedTime * 1000 : 2000);
        data = { simulated: true };
      }

      return {
        status: "success",
        output: step.description,
        data,
        duration: Date.now() - stepStart,
      };
    } catch (error: any) {
      return {
        status: "failed",
        error: error.message || String(error),
        duration: Date.now() - stepStart,
      };
    }
  }

  /**
   * Parse a command string like "copado-hx commit" into a method name.
   */
  private parseCommand(command: string): { method: string; subcommand?: string } {
    const parts = command.replace("copado-hx ", "").split(" ");
    const method = parts[0];
    const subcommand = parts[1];
    return { method, subcommand };
  }

  /**
   * Interactive confirmation prompt.
   */
  private askConfirmation(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      rl.question(`\n⚠️  CHECKPOINT: ${message} [yes/no]: `, (answer) => {
        rl.close();
        resolve(
          answer.toLowerCase() === "yes" ||
          answer.toLowerCase() === "y"
        );
      });
    });
  }

  /**
   * Transition the state machine based on the current step.
   */
  private transitionForStep(step: WorkflowStep): void {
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
  getProgress(): {
    current: number;
    total: number;
    percentage: number;
    currentStep?: WorkflowStep;
  } {
    return {
      current: this.currentStepIndex,
      total: this.steps.length,
      percentage: Math.round(
        (this.currentStepIndex / this.steps.length) * 100
      ),
      currentStep: this.steps[this.currentStepIndex],
    };
  }

  /**
   * Get the workflow ID.
   */
  getWorkflowId(): string {
    return this.workflowId;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
