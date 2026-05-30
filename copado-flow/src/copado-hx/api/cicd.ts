// ─────────────────────────────────────────────
// copado-flow — Copado CI/CD API Client
// ─────────────────────────────────────────────

import axios, { AxiosInstance } from "axios";
import Bottleneck from "bottleneck";

export interface CommitRequest {
  userStoryId: string;
  message: string;
  files: string[];
}

export interface PromoteRequest {
  userStoryId: string;
  targetEnv: string;
  validateOnly: boolean;
}

export interface CommitResponse {
  id: string;
  status: string;
  commitId: string;
  files: string[];
}

export interface PromoteResponse {
  id: string;
  status: string;
  promotionId: string;
  jobExecutionId: string;
}

export interface JobStatusResponse {
  id: string;
  status: "queued" | "in_progress" | "completed" | "failed";
  progress: number;
  result?: any;
  error?: string;
}

export class CopadoCICDAPI {
  private client: AxiosInstance;
  private limiter: Bottleneck;

  constructor(baseUrl: string, apiToken: string) {
    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        "X-Authorization": apiToken,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    this.limiter = new Bottleneck({
      maxConcurrent: 2,
      minTime: 500,
    });
  }

  async commit(args: CommitRequest): Promise<CommitResponse> {
    return this.post("/actions/commit", args);
  }

  async promote(args: PromoteRequest): Promise<PromoteResponse> {
    return this.post("/actions/promote", args);
  }

  async getJobStatus(jobId: string): Promise<JobStatusResponse> {
    return this.get(`/job-executions/${jobId}`);
  }

  async getUserStory(storyId: string): Promise<any> {
    return this.get(`/user-stories/${storyId}`);
  }

  async listUserStories(pipelineId?: string): Promise<any[]> {
    const params = pipelineId ? { pipelineId } : {};
    return this.get("/user-stories", params);
  }

  private async get(path: string, params?: any): Promise<any> {
    return this.limiter.schedule(async () => {
      const response = await this.client.get(path, { params });
      return response.data;
    });
  }

  private async post(path: string, data: any): Promise<any> {
    return this.limiter.schedule(async () => {
      const response = await this.client.post(path, data);
      return response.data;
    });
  }
}
