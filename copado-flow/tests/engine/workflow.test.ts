import { WorkflowExecutor } from "../../src/engine/workflow";
import { CopadoHxMock } from "../../src/copado-hx/mock";
import { Intent } from "../../src/types";
import { eventBus } from "../../src/core/events";
import { stateMachine } from "../../src/engine/state-machine";

describe("Workflow Executor", () => {
  let mockRunner: CopadoHxMock;

  beforeEach(() => {
    mockRunner = new CopadoHxMock(0.01); // ultra fast for testing
    eventBus.clearHistory();
    stateMachine.reset();
  });

  it("should execute steps sequentially and update state", async () => {
    const testIntent: Intent = {
      type: "STATUS_CHECK",
      entities: {},
      steps: [
        {
          id: "step-1",
          command: "copado-hx status",
          description: "Check pipeline status",
          estimatedTime: 0.1,
          status: "pending",
        },
      ],
      checkpoints: [],
    };

    const executor = new WorkflowExecutor(testIntent, mockRunner);
    const result = await executor.execute();

    expect(result.steps.length).toBe(1);
    expect(result.steps[0].status).toBe("success");
    expect(stateMachine.getState()).toBe("COMPLETE");
  });

  it("should fail gracefully and transition state to FAILED on runner error", async () => {
    const brokenRunner = {
      status: jest.fn().mockRejectedValue(new Error("API Connection Error")),
    };

    const testIntent: Intent = {
      type: "STATUS_CHECK",
      entities: {},
      steps: [
        {
          id: "step-1",
          command: "copado-hx status",
          description: "Check pipeline status",
          estimatedTime: 0.1,
          status: "pending",
        },
      ],
      checkpoints: [],
    };

    const executor = new WorkflowExecutor(testIntent, brokenRunner);
    await expect(executor.execute()).rejects.toThrow("API Connection Error");
    expect(stateMachine.getState()).toBe("FAILED");
  });
});
