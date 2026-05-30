// ─────────────────────────────────────────────
// copado-flow — Copado CRT API Client
// ─────────────────────────────────────────────

import axios, { AxiosInstance } from "axios";
import Bottleneck from "bottleneck";

export interface BuildResponse {
  id: string;
  status: string;
  buildNumber: number;
}

export interface TestStatusResponse {
  id: string;
  status: "Queued" | "Running" | "Succeeded" | "Failed";
  progress: number;
  results?: TestResultEntry[];
}

export interface TestResultEntry {
  name: string;
  status: "Passed" | "Failed" | "Skipped";
  duration: number;
  error?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CopadoCRTAPI {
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

  async triggerTest(projectId: string, jobId: string): Promise<BuildResponse> {
    return this.limiter.schedule(async () => {
      const response = await this.client.post(
        `/pace/v4/projects/${projectId}/jobs/${jobId}/builds`,
        {}
      );
      return response.data;
    });
  }

  async getTestStatus(
    projectId: string,
    jobId: string,
    buildId: string
  ): Promise<TestStatusResponse> {
    return this.limiter.schedule(async () => {
      const response = await this.client.get(
        `/pace/v4/projects/${projectId}/jobs/${jobId}/builds/${buildId}`
      );
      return response.data;
    });
  }

  async *pollTestStatus(
    projectId: string,
    jobId: string,
    buildId: string,
    intervalMs = 5000
  ): AsyncGenerator<TestStatusResponse> {
    while (true) {
      const status = await this.getTestStatus(projectId, jobId, buildId);
      yield status;

      if (status.status === "Succeeded" || status.status === "Failed") {
        break;
      }

      await sleep(intervalMs);
    }
  }
}
