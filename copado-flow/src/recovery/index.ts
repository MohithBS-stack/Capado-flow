// ─────────────────────────────────────────────
// copado-flow — Recovery Engine
// ─────────────────────────────────────────────
// Resume interrupted workflows, rollback to
// checkpoints, and restore state.

import * as fs from "fs";
import * as path from "path";
import { RecoveryCheckpoint } from "../types";
import { eventBus } from "../core/events";

const RECOVERY_DIR = ".copado-flow/recovery";
const CHECKPOINT_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

class RecoveryEngine {
  private baseDir: string;

  constructor(projectRoot?: string) {
    const root = projectRoot || process.cwd();
    this.baseDir = path.join(root, RECOVERY_DIR);
  }

  /**
   * Save a recovery checkpoint.
   */
  async saveCheckpoint(checkpoint: RecoveryCheckpoint): Promise<void> {
    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }

      const filePath = path.join(
        this.baseDir,
        `${checkpoint.workflowId}.json`
      );

      // Load existing checkpoints for this workflow
      let checkpoints: RecoveryCheckpoint[] = [];
      if (fs.existsSync(filePath)) {
        try {
          checkpoints = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        } catch {
          checkpoints = [];
        }
      }

      checkpoints.push(checkpoint);
      fs.writeFileSync(filePath, JSON.stringify(checkpoints, null, 2));

      eventBus.emit("CHECKPOINT_SAVED", {
        workflowId: checkpoint.workflowId,
        stepIndex: checkpoint.stepIndex,
      });
    } catch (err: any) {
      console.warn(`⚠️  Failed to save checkpoint: ${err.message}`);
    }
  }

  /**
   * Get the latest checkpoint for a workflow.
   */
  getLatestCheckpoint(workflowId: string): RecoveryCheckpoint | null {
    try {
      const filePath = path.join(this.baseDir, `${workflowId}.json`);

      if (!fs.existsSync(filePath)) return null;

      const checkpoints: RecoveryCheckpoint[] = JSON.parse(
        fs.readFileSync(filePath, "utf-8")
      );

      // Filter expired checkpoints
      const valid = checkpoints.filter(
        (cp) => Date.now() - cp.timestamp < CHECKPOINT_EXPIRY_MS
      );

      if (valid.length === 0) return null;

      return valid[valid.length - 1];
    } catch {
      return null;
    }
  }

  /**
   * Restore from a checkpoint — returns the saved state.
   */
  async restore(workflowId: string): Promise<RecoveryCheckpoint | null> {
    const checkpoint = this.getLatestCheckpoint(workflowId);

    if (!checkpoint) {
      console.log("❌ No recovery checkpoint found for this workflow.");
      return null;
    }

    checkpoint.status = "restored";

    eventBus.emit("CHECKPOINT_RESTORED", {
      workflowId,
      stepIndex: checkpoint.stepIndex,
    });

    eventBus.emit("RECOVERY_STARTED", {
      workflowId,
      fromStep: checkpoint.stepIndex,
    });

    console.log(
      `✅ Restored checkpoint: workflow ${workflowId}, step ${checkpoint.stepIndex}`
    );

    return checkpoint;
  }

  /**
   * List all recoverable workflows.
   */
  listRecoverable(): Array<{
    workflowId: string;
    lastStep: number;
    timestamp: number;
    age: string;
  }> {
    try {
      if (!fs.existsSync(this.baseDir)) return [];

      const files = fs.readdirSync(this.baseDir).filter((f) => f.endsWith(".json"));

      return files
        .map((file) => {
          try {
            const filePath = path.join(this.baseDir, file);
            const checkpoints: RecoveryCheckpoint[] = JSON.parse(
              fs.readFileSync(filePath, "utf-8")
            );

            const latest = checkpoints[checkpoints.length - 1];

            if (!latest || Date.now() - latest.timestamp > CHECKPOINT_EXPIRY_MS) {
              return null;
            }

            const ageMs = Date.now() - latest.timestamp;
            const ageMinutes = Math.round(ageMs / 60000);
            const age =
              ageMinutes < 60
                ? `${ageMinutes}m ago`
                : `${Math.round(ageMinutes / 60)}h ago`;

            return {
              workflowId: latest.workflowId,
              lastStep: latest.stepIndex,
              timestamp: latest.timestamp,
              age,
            };
          } catch {
            return null;
          }
        })
        .filter(Boolean) as any[];
    } catch {
      return [];
    }
  }

  /**
   * Clean up expired checkpoints.
   */
  cleanup(): number {
    try {
      if (!fs.existsSync(this.baseDir)) return 0;

      const files = fs.readdirSync(this.baseDir).filter((f) => f.endsWith(".json"));
      let cleaned = 0;

      for (const file of files) {
        const filePath = path.join(this.baseDir, file);
        try {
          const checkpoints: RecoveryCheckpoint[] = JSON.parse(
            fs.readFileSync(filePath, "utf-8")
          );

          const valid = checkpoints.filter(
            (cp) => Date.now() - cp.timestamp < CHECKPOINT_EXPIRY_MS
          );

          if (valid.length === 0) {
            fs.unlinkSync(filePath);
            cleaned++;
          } else if (valid.length < checkpoints.length) {
            fs.writeFileSync(filePath, JSON.stringify(valid, null, 2));
          }
        } catch {
          // Skip corrupted files
        }
      }

      return cleaned;
    } catch {
      return 0;
    }
  }

  /**
   * Delete a specific workflow's checkpoints.
   */
  deleteWorkflow(workflowId: string): boolean {
    try {
      const filePath = path.join(this.baseDir, `${workflowId}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

export const recoveryEngine = new RecoveryEngine();
export { RecoveryEngine };
