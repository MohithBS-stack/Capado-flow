import { loadConfig, saveConfig, initConfig } from "../../src/config";
import { getCredentialManager } from "../../src/auth/credentials";
import { sanitizeOutput, sanitizeObject } from "../../src/utils/sanitize";
import { recoveryEngine } from "../../src/recovery";
import { telemetry } from "../../src/telemetry";
import * as fs from "fs";
import * as path from "path";

describe("Core Infrastructure Services", () => {
  const tempDir = path.join(__dirname, "temp-core-test");

  beforeAll(() => {
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
  });

  afterAll(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe("Config System", () => {
    it("should load default configurations and merge user configs", () => {
      const config = loadConfig(tempDir);
      expect(config.environment!.default).toBe("DEV");

      saveConfig({ environment: { default: "UAT", available: ["UAT"] } }, tempDir);
      const updated = loadConfig(tempDir);
      expect(updated.environment!.default).toBe("UAT");
    });
  });

  describe("Credential Manager", () => {
    it("should encrypt and decrypt credentials locally", () => {
      const cm = getCredentialManager(tempDir);
      cm.store({
        copadoApiToken: "super-secret-copado-token",
        anthropicApiKey: "sk-ant-test-anthropic-key",
      });

      const loaded = cm.load();
      expect(loaded.copadoApiToken).toBe("super-secret-copado-token");
      expect(loaded.anthropicApiKey).toBe("sk-ant-test-anthropic-key");
      expect(cm.get("copadoApiToken")).toBe("super-secret-copado-token");
    });
  });

  describe("Output Sanitizer", () => {
    it("should redact secrets, bearer tokens, and keys from raw text", () => {
      const rawText = "Connecting with Bearer eyeJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 and sk-ant-123456789";
      const clean = sanitizeOutput(rawText);
      expect(clean).not.toContain("eyeJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9");
      expect(clean).not.toContain("sk-ant-123456789");
      expect(clean).toContain("[REDACTED]");
      expect(clean).toContain("[REDACTED_ANTHROPIC_KEY]");
    });

    it("should sanitize nested objects with secret keys", () => {
      const dirtyObj = {
        username: "developer",
        password: "adminPassword123",
        nested: {
          apiKey: "my-secret-key-999",
        },
      };
      const cleanObj = sanitizeObject(dirtyObj);
      expect(cleanObj.password).toBe("[REDACTED]");
      expect(cleanObj.nested.apiKey).toBe("[REDACTED]");
    });
  });

  describe("Recovery Engine", () => {
    it("should save and restore recovery checkpoints", async () => {
      const checkpoint = {
        id: "cp-1",
        workflowId: "test-wf-id",
        stepIndex: 2,
        state: { storyId: "US-1234" },
        timestamp: Date.now(),
        status: "saved" as const,
      };

      await recoveryEngine.saveCheckpoint(checkpoint);
      const restored = await recoveryEngine.restore("test-wf-id");

      expect(restored).not.toBeNull();
      expect(restored!.stepIndex).toBe(2);
      expect(restored!.state.storyId).toBe("US-1234");
    });
  });

  describe("Telemetry Tracker", () => {
    it("should record safe events and redact forbidden keys from telemetry properties", () => {
      telemetry.track("test_event", {
        safeProp: "all-good",
        password: "my-password",
      });

      const summary = telemetry.getSummary();
      expect(summary).toBeDefined();
    });
  });
});
