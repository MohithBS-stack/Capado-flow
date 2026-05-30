// ─────────────────────────────────────────────
// copado-flow — Domain: Story Service
// ─────────────────────────────────────────────
// Business logic for user story management.

import { UserStory } from "../../types";
import { eventBus } from "../../core/events";
import { getAgentMemory } from "../../agents/memory";

export class StoryService {
  private commandRunner: any;

  constructor(commandRunner: any) {
    this.commandRunner = commandRunner;
  }

  /**
   * Get the current active user story.
   * Uses session memory or fetches from API.
   */
  async getCurrent(): Promise<UserStory> {
    const memory = getAgentMemory();
    const cached = memory.getCurrentStory();

    if (cached) {
      return {
        id: cached.id,
        name: cached.name,
        status: cached.status as UserStory["status"],
        environment: "DEV",
        components: [],
      };
    }

    const data = await this.commandRunner.story();

    const story: UserStory = {
      id: data.id,
      name: data.name,
      status: data.status,
      environment: data.environment || "DEV",
      components: data.components || [],
      pipelineId: data.pipeline,
    };

    // Cache in memory
    memory.setCurrentStory({
      id: story.id,
      name: story.name,
      status: story.status,
    });

    return story;
  }

  /**
   * List all user stories.
   */
  async list(): Promise<UserStory[]> {
    if (typeof this.commandRunner.storyList === "function") {
      const data = await this.commandRunner.storyList();
      return data.map((d: any) => ({
        id: d.id,
        name: d.name,
        status: d.status,
        environment: d.environment || "DEV",
        components: d.components || [],
      }));
    }

    // Fallback: single story
    const current = await this.getCurrent();
    return [current];
  }

  /**
   * Set the active user story.
   */
  setActive(storyId: string, name?: string): void {
    const memory = getAgentMemory();
    memory.setCurrentStory({
      id: storyId,
      name: name || storyId,
      status: "In Progress",
    });
  }
}
