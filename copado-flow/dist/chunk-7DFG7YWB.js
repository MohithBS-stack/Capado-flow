import {
  eventBus
} from "./chunk-IP2ZWBZP.js";

// src/agents/copado-ai.ts
import axios from "axios";
var MOCK_RESPONSES = {
  build: [
    "I've analyzed your metadata. You should commit: ApexClass/LeadScoring.cls, CustomObject/Lead.object, ApexTrigger/LeadScoringTrigger.trigger, CustomField/Lead.Score__c.field, Layout/Lead-Lead Layout.layout, and ApexClass/LeadScoringTest.cls.",
    "The code looks good. I'd recommend adding null checks in LeadScoring.cls line 45 before deploying.",
    "I found 6 metadata components changed in your local workspace that should be committed."
  ],
  test: [
    "I've generated a CRT QWord test script for LeadScoring.cls. The script covers:\n1. Positive scoring scenario\n2. Negative scoring scenario\n3. Bulk operations (200+ records)\n4. Edge case: null field values",
    "Test coverage for LeadScoring.cls is currently at 87%. You need at least 75% for deployment.",
    "I recommend running the smoke test suite first, then the full regression suite if smoke passes."
  ],
  release: [
    "Deployment failed due to Apex test coverage below 75% in production.\n\nRoot cause: LeadScoringBatch.cls has 0% coverage.\n\nSuggested fix:\n1. Ask Test Agent to generate test class for LeadScoringBatch\n2. Commit the new test class\n3. Re-run the deployment",
    "The deployment to UAT completed successfully. All validation checks passed.",
    "I see a potential dependency conflict with the Lead.object \u2014 there's a pending field-level security change in UAT that may block this deployment."
  ],
  plan: [
    "US-1234 has no conflicts with other user stories in the current sprint. Safe to promote.",
    "I found 2 stories targeting the same Lead object:\n- US-1234: Lead Scoring Feature\n- US-5678: Lead Assignment Rules\n\nRecommend promoting US-1234 first as US-5678 depends on the Score__c field.",
    "Sprint backlog analysis complete. 3 stories ready to promote, 2 blocked on code review."
  ],
  operate: [
    "Change management record created for deployment to PROD:\n- CR-2024-0615\n- Risk: Low\n- Approver: Release Manager\n- Window: Business hours",
    "Documentation updated. Release notes have been auto-generated from commit messages.",
    "Post-deployment verification checklist:\n1. \u2713 Apex tests passing\n2. \u2713 Custom object accessible\n3. \u2713 Trigger firing correctly"
  ]
};
var CopadoAIClient = class {
  baseUrl;
  apiKey;
  client;
  mockMode;
  dialogues = /* @__PURE__ */ new Map();
  constructor(apiKey, baseUrl) {
    this.baseUrl = baseUrl || "https://copadogpt-api.robotic.copado.com";
    this.apiKey = apiKey || null;
    this.mockMode = !apiKey;
    if (apiKey) {
      this.client = axios.create({
        baseURL: this.baseUrl,
        headers: {
          "X-Authorization": apiKey,
          "Content-Type": "application/json"
        },
        timeout: 3e4
      });
    } else {
      this.client = null;
    }
  }
  /**
   * Ask an agent a question and get a response.
   */
  async ask(agent, prompt) {
    if (this.mockMode) {
      return this.mockAsk(agent, prompt);
    }
    try {
      const dialogue = await this.startDialogue(agent);
      const response = await this.client.post(
        `/dialogues/${dialogue.id}/messages`,
        { content: prompt }
      );
      const message = response.data.message || response.data.content;
      eventBus.emit("AI_RESPONSE", {
        agent,
        prompt: prompt.substring(0, 100),
        responseLength: message.length
      });
      dialogue.messages.push(
        { role: "user", content: prompt, timestamp: Date.now() },
        { role: "agent", content: message, timestamp: Date.now() }
      );
      return message;
    } catch (error) {
      console.warn(`\u26A0\uFE0F  Agent API unavailable, using mock response`);
      return this.mockAsk(agent, prompt);
    }
  }
  /**
   * Ask an agent with streaming response.
   */
  async *askStream(agent, prompt) {
    if (this.mockMode) {
      const response = await this.mockAsk(agent, prompt);
      const words = response.split(" ");
      for (const word of words) {
        yield word + " ";
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return;
    }
    try {
      const dialogue = await this.startDialogue(agent);
      const response = await this.client.post(
        `/dialogues/${dialogue.id}/messages`,
        { content: prompt, stream: true },
        { responseType: "stream" }
      );
      for await (const chunk of response.data) {
        yield chunk.toString();
      }
    } catch {
      const response = await this.mockAsk(agent, prompt);
      yield response;
    }
  }
  /**
   * Start a new dialogue with an agent.
   */
  async startDialogue(agent) {
    const id = `dlg-${agent}-${Date.now()}`;
    const dialogue = {
      id,
      agent,
      messages: [],
      startedAt: Date.now(),
      status: "active"
    };
    this.dialogues.set(id, dialogue);
    if (!this.mockMode && this.client) {
      try {
        const response = await this.client.post("/dialogues", { agent });
        dialogue.id = response.data.id || id;
      } catch {
      }
    }
    return dialogue;
  }
  /**
   * Mock agent response based on agent type and context.
   */
  async mockAsk(agent, prompt) {
    await new Promise(
      (resolve) => setTimeout(resolve, 1e3 + Math.random() * 1e3)
    );
    const responses = MOCK_RESPONSES[agent];
    const index = Math.floor(Math.random() * responses.length);
    eventBus.emit("AI_RESPONSE", {
      agent,
      mock: true,
      prompt: prompt.substring(0, 100)
    });
    return responses[index];
  }
  /**
   * Check if running in mock mode.
   */
  isMock() {
    return this.mockMode;
  }
  /**
   * Get all active dialogues.
   */
  getDialogues() {
    return Array.from(this.dialogues.values());
  }
};

export {
  CopadoAIClient
};
