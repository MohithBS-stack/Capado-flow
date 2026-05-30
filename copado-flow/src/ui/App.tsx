// ─────────────────────────────────────────────
// copado-flow — Main App Component
// ─────────────────────────────────────────────
// Top-level Ink application that orchestrates
// all UI elements based on workflow state.

import React, { useState, useEffect } from "react";
import { Box, Text } from "ink";
import { PipelineFlow } from "./PipelineFlow";
import { StepProgress } from "./ProgressBar";
import { ErrorDisplay } from "./ErrorDisplay";
import { PipelineStatus, WorkflowStep, WorkflowState } from "../types";
import { eventBus } from "../core/events";

interface AppProps {
  intent?: string;
  steps?: WorkflowStep[];
  initialState?: WorkflowState;
}

export const App: React.FC<AppProps> = ({ intent, steps = [], initialState = "IDLE" }) => {
  const [state, setState] = useState<WorkflowState>(initialState);
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus>({
    dev: "completed",
    uat: "pending",
    prod: "pending",
    currentStep: "",
    activities: [],
  });
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    unsubs.push(
      eventBus.on("STATE_CHANGED", (e: any) => {
        setState(e.payload.to);
      })
    );

    unsubs.push(
      eventBus.on("JOB_STARTED", (e: any) => {
        setCurrentStep(e.payload.stepIndex);
        addMessage(`⟳ ${e.payload.step}`);

        // Update pipeline status based on command
        const cmd = e.payload.command?.toLowerCase() || "";
        if (cmd.includes("promote") || cmd.includes("deploy")) {
          const env = cmd.includes("prod") ? "prod" : "uat";
          setPipelineStatus((prev: any) => ({
            ...prev,
            [env]: "in_progress" as const,
            currentStep: e.payload.step,
          }));
        }
      })
    );

    unsubs.push(
      eventBus.on("JOB_COMPLETED", (e: any) => {
        if (e.payload.status === "success") {
          addMessage(`✅ Step ${e.payload.stepIndex + 1} completed`);
        }
      })
    );

    unsubs.push(
      eventBus.on("ERROR_DETECTED", (e: any) => {
        setError(e.payload.error);
      })
    );

    unsubs.push(
      eventBus.on("WORKFLOW_COMPLETED", (e: any) => {
        addMessage(`✨ Flow complete in ${formatDuration(e.payload.duration)}`);
      })
    );

    return () => unsubs.forEach((u) => u());
  }, []);

  const addMessage = (msg: string) => {
    setMessages((prev) => [...prev.slice(-10), msg]);
  };

  return (
    <Box flexDirection="column" padding={1}>
      {/* Header */}
      <Box marginBottom={1}>
        <Text bold color="cyan">🤖 copado-flow</Text>
        {intent && (
          <Text dimColor> — {intent}</Text>
        )}
      </Box>

      {/* Pipeline Visualization */}
      <PipelineFlow
        pipeline={{
          status: pipelineStatus,
        }}
      />

      {/* Step Progress */}
      {steps.length > 0 && (
        <StepProgress
          steps={steps.map((s) => ({
            description: s.description,
            status: s.status || "pending",
          }))}
          current={currentStep}
        />
      )}

      {/* Error Display */}
      {error && (
        <ErrorDisplay error={error} severity="high" />
      )}

      {/* Live Messages */}
      {messages.length > 0 && (
        <Box flexDirection="column" marginTop={1}>
          {messages.map((msg, i) => (
            <Text key={i} dimColor={i < messages.length - 1}>
              {msg}
            </Text>
          ))}
        </Box>
      )}

      {/* State indicator */}
      <Box marginTop={1}>
        <Text dimColor>State: </Text>
        <Text color={
          state === "COMPLETE" ? "green" :
          state === "FAILED" ? "red" :
          state === "IDLE" ? "gray" : "yellow"
        }>
          {state}
        </Text>
      </Box>
    </Box>
  );
};

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remaining}s` : `${seconds}s`;
}
