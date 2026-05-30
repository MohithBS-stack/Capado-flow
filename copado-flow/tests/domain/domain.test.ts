import { StoryService } from "../../src/domain/story";
import { DeploymentService } from "../../src/domain/deployment";
import { TestingService } from "../../src/domain/testing";
import { AgentService } from "../../src/domain/agent";
import { WorkflowService } from "../../src/domain/workflow";
import { CopadoHxMock } from "../../src/copado-hx/mock";

describe("Domain Services Suite", () => {
  let mockRunner: CopadoHxMock;

  beforeEach(() => {
    mockRunner = new CopadoHxMock(0.001);
  });

  describe("StoryService", () => {
    it("should fetch current story and update memory", async () => {
      const storyService = new StoryService(mockRunner);
      const story = await storyService.getCurrent();
      expect(story.id).toBe("US-1234");
      expect(story.name).toContain("Lead Scoring");
    });
  });

  describe("DeploymentService", () => {
    it("should promote successfully in mock mode", async () => {
      const deployService = new DeploymentService(mockRunner);
      const promoteResult = await deployService.promote({
        env: "UAT",
        userStoryId: "US-1234",
      });
      expect(promoteResult.status).toBe("success");
    });

    it("should generate release notes", async () => {
      const deployService = new DeploymentService(mockRunner);
      const notes = await deployService.generateReleaseNotes("US-1234");
      expect(notes.userStory).toBe("US-1234");
      expect(notes.components.length).toBeGreaterThan(0);
    });
  });

  describe("TestingService", () => {
    it("should execute tests in mock mode", async () => {
      const testService = new TestingService(mockRunner);
      const testResult = await testService.runTests({ suite: "smoke" });
      expect(testResult.status).toBe("success");
      expect(testResult.passed).toBe(3);
    });
  });

  describe("AgentService", () => {
    it("should route questions to correct agent personas", async () => {
      const agentService = new AgentService();
      const agents = agentService.listAgents();
      expect(agents.length).toBe(5);
      expect(agents.map(a => a.type)).toContain("build");
      expect(agents.map(a => a.type)).toContain("release");
    });
  });

  describe("WorkflowService", () => {
    it("should execute full multi-step workflows", async () => {
      const workflowService = new WorkflowService(mockRunner);
      const result = await workflowService.deliverStory("US-1234");
      expect(result.story.id).toBe("US-1234");
      expect(result.commitResult.status).toBe("success");
      expect(result.promoteResult.status).toBe("success");
      expect(result.testResult.status).toBe("success");
      expect(result.deployResult.status).toBe("success");
      expect(result.releaseNotes.userStory).toBe("US-1234");
    });
  });
});
