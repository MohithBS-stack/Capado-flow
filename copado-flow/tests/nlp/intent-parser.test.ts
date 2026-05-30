import { parseIntent } from "../../src/nlp/intent-parser";
import { eventBus } from "../../src/core/events";

describe("Intent Parser", () => {
  beforeEach(() => {
    eventBus.clearHistory();
  });

  it("should fall back to regex parsing when API key is missing", async () => {
    const intent = await parseIntent("ship my feature to UAT");
    expect(intent.type).toBe("DEPLOY_WORKFLOW");
    expect(intent.entities.target_env).toBe("UAT");
    expect(intent.steps.length).toBeGreaterThan(0);
  });

  it("should add human checkpoint before PROD deployment", async () => {
    const intent = await parseIntent("deploy to PROD");
    expect(intent.type).toBe("DEPLOY_WORKFLOW");
    expect(intent.entities.target_env).toBe("PROD");

    const hasProdDeploy = intent.steps.some(
      (s) => s.command.includes("deploy") && s.args?.env === "PROD"
    );
    expect(hasProdDeploy).toBe(true);
    expect(intent.checkpoints.length).toBeGreaterThan(0);
    expect(intent.checkpoints[0].type).toBe("approval");
  });

  it("should parse debug intent", async () => {
    const intent = await parseIntent("why did my last deployment fail?");
    expect(intent.type).toBe("DEBUG");
    expect(intent.steps[0].command).toBe("copado-hx status");
  });

  it("should parse status check intent", async () => {
    const intent = await parseIntent("show pipeline status");
    expect(intent.type).toBe("STATUS_CHECK");
  });
});
