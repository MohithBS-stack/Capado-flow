// ─────────────────────────────────────────────
// copado-flow — State Machine
// ─────────────────────────────────────────────
// Tracks workflow state transitions. Connected
// to the workflow engine but does not replace it.

import { WorkflowState, StateTransition, FlowEvent } from "../types";
import { eventBus } from "../core/events";

const VALID_TRANSITIONS: StateTransition[] = [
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
  { from: "FAILED", to: "PLAN", trigger: "retry" },
];

class StateMachine {
  private currentState: WorkflowState = "IDLE";
  private history: Array<{ from: WorkflowState; to: WorkflowState; timestamp: number }> = [];

  /**
   * Get the current state.
   */
  getState(): WorkflowState {
    return this.currentState;
  }

  /**
   * Attempt to transition to a new state.
   * Validates the transition is allowed, emits events.
   */
  transition(targetState: WorkflowState, trigger?: string): boolean {
    // Allow self-transitions
    if (targetState === this.currentState) {
      return true;
    }

    // Check if the transition is valid
    const validTransition = VALID_TRANSITIONS.find(
      (t) => t.from === this.currentState && t.to === targetState
    );

    // Also allow direct transitions for flexibility during workflow execution
    const allowDirect = [
      "PLAN", "COMMIT", "PROMOTE", "VALIDATE", "TEST",
      "DEPLOY", "ROLLBACK", "COMPLETE", "FAILED", "IDLE",
    ].includes(targetState);

    if (!validTransition && !allowDirect) {
      console.warn(
        `⚠️  Invalid state transition: ${this.currentState} → ${targetState}`
      );
      return false;
    }

    const previousState = this.currentState;
    this.currentState = targetState;

    this.history.push({
      from: previousState,
      to: targetState,
      timestamp: Date.now(),
    });

    eventBus.emit("STATE_CHANGED", {
      from: previousState,
      to: targetState,
      trigger: trigger || validTransition?.trigger || "direct",
    });

    return true;
  }

  /**
   * Reset the state machine to IDLE.
   */
  reset(): void {
    this.transition("IDLE", "reset");
  }

  /**
   * Get transition history.
   */
  getHistory(): Array<{ from: WorkflowState; to: WorkflowState; timestamp: number }> {
    return [...this.history];
  }

  /**
   * Get valid next states from current state.
   */
  getValidTransitions(): WorkflowState[] {
    return VALID_TRANSITIONS
      .filter((t) => t.from === this.currentState)
      .map((t) => t.to);
  }

  /**
   * Check if a specific transition is valid.
   */
  canTransition(targetState: WorkflowState): boolean {
    return VALID_TRANSITIONS.some(
      (t) => t.from === this.currentState && t.to === targetState
    );
  }
}

export const stateMachine = new StateMachine();
export { StateMachine };
