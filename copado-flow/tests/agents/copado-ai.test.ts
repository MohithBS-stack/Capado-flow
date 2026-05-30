import { CopadoAIClient } from "../../src/agents/copado-ai";
import { getAgentMemory } from "../../src/agents/memory";

describe("Copado AI Client & Memory", () => {
  let aiClient: CopadoAIClient;

  beforeEach(() => {
    aiClient = new CopadoAIClient(); // running in mock mode
    getAgentMemory().clear();
  });

  it("should return static mock responses without API key", async () => {
    const buildResponse = await aiClient.ask("build", "what changes are in US-1234?");
    expect(
      buildResponse.includes("LeadScoring.cls") ||
      buildResponse.includes("6 metadata components")
    ).toBe(true);

    const testResponse = await aiClient.ask("test", "run smoke tests");
    expect(
      testResponse.includes("CRT QWord") ||
      testResponse.includes("Test coverage") ||
      testResponse.includes("smoke test suite")
    ).toBe(true);
  });

  it("should record context changes in Agent Memory", () => {
    const memory = getAgentMemory();
    memory.setCurrentStory({ id: "US-1234", name: "Lead Scoring Rules", status: "In Progress" });
    
    const context = memory.buildContextSummary();
    expect(context).toContain("US-1234");
    expect(context).toContain("Lead Scoring Rules");
  });
});
