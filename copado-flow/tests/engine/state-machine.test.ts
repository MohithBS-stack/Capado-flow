import { stateMachine } from "../../src/engine/state-machine";

describe("State Machine", () => {
  beforeEach(() => {
    stateMachine.reset();
  });

  it("should initialize in IDLE state", () => {
    expect(stateMachine.getState()).toBe("IDLE");
  });

  it("should transition state correctly through valid paths", () => {
    stateMachine.transition("PLAN");
    expect(stateMachine.getState()).toBe("PLAN");

    stateMachine.transition("COMMIT");
    expect(stateMachine.getState()).toBe("COMMIT");

    stateMachine.transition("PROMOTE");
    expect(stateMachine.getState()).toBe("PROMOTE");
  });

  it("should reject invalid transitions in canTransition", () => {
    // Cannot transition from IDLE straight to ROLLBACK
    expect(stateMachine.canTransition("ROLLBACK")).toBe(false);
    expect(stateMachine.canTransition("PLAN")).toBe(true);
  });
});
