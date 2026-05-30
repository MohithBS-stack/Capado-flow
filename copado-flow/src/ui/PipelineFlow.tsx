// ─────────────────────────────────────────────
// copado-flow — Pipeline Flow Visualization
// ─────────────────────────────────────────────
// React/Ink component for live ASCII pipeline chart.

import React, { useState, useEffect } from "react";
import { Box, Text } from "ink";
import { PipelineStatus, EnvironmentStatus, Activity } from "../types";

interface PipelineFlowProps {
  pipeline: {
    status: PipelineStatus;
    onUpdate?: (callback: (status: PipelineStatus) => void) => () => void;
  };
}

export const PipelineFlow: React.FC<PipelineFlowProps> = ({ pipeline }) => {
  const [status, setStatus] = useState<PipelineStatus>(pipeline.status);

  useEffect(() => {
    if (pipeline.onUpdate) {
      const unsubscribe = pipeline.onUpdate(setStatus);
      return unsubscribe;
    }
  }, [pipeline]);

  return (
    <Box borderStyle="round" borderColor="cyan" paddingX={2} paddingY={1} flexDirection="column">
      <Text bold color="cyan">Pipeline Flow</Text>
      <Text> </Text>
      <Box>
        <EnvNode name="DEV" status={status.dev} />
        <Text color="gray"> → </Text>
        <EnvNode name="UAT" status={status.uat} />
        <Text color="gray"> → </Text>
        <EnvNode name="PROD" status={status.prod} />
      </Box>
      {status.currentStep && (
        <>
          <Text> </Text>
          <Text dimColor>  ↓</Text>
          <Text dimColor>  {status.currentStep}</Text>
        </>
      )}
      {status.progress !== undefined && status.progress > 0 && status.progress < 100 && (
        <>
          <Text> </Text>
          <ProgressBar progress={status.progress} />
        </>
      )}
      {status.activities && status.activities.length > 0 && (
        <>
          <Text> </Text>
          <Text dimColor>Recent Activity:</Text>
          {status.activities.slice(0, 5).map((activity: Activity, i: number) => (
            <ActivityLine key={i} activity={activity} />
          ))}
        </>
      )}
    </Box>
  );
};

// ── Environment Node ──

interface EnvNodeProps {
  name: string;
  status: EnvironmentStatus;
}

const EnvNode: React.FC<EnvNodeProps> = ({ name, status }) => {
  const icon =
    status === "completed" ? "✓" :
    status === "in_progress" ? "⟳" :
    status === "failed" ? "✗" : "○";

  const color =
    status === "completed" ? "green" :
    status === "in_progress" ? "yellow" :
    status === "failed" ? "red" : "gray";

  return <Text color={color}>[{icon}] {name}</Text>;
};

// ── Progress Bar ──

interface ProgressBarProps {
  progress: number;
  width?: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ progress, width = 20 }) => {
  const filled = Math.floor((progress / 100) * width);
  const empty = width - filled;

  return (
    <Text>
      <Text color="green">{"█".repeat(filled)}</Text>
      <Text color="gray">{"░".repeat(empty)}</Text>
      {" "}
      <Text>{progress}%</Text>
    </Text>
  );
};

// ── Activity Line ──

interface ActivityLineProps {
  activity: Activity;
}

const ActivityLine: React.FC<ActivityLineProps> = ({ activity }) => {
  const icon =
    activity.type === "success" ? "✓" :
    activity.type === "error" ? "✗" :
    activity.type === "warning" ? "⚠" : "•";

  const color =
    activity.type === "success" ? "green" :
    activity.type === "error" ? "red" :
    activity.type === "warning" ? "yellow" : "gray";

  const age = formatAge(activity.timestamp);

  return (
    <Text>
      <Text color={color}>  {icon} </Text>
      <Text>{activity.message}</Text>
      <Text dimColor> ({age})</Text>
    </Text>
  );
};

// ── Utility ──

function formatAge(timestamp: number): string {
  const ms = Date.now() - timestamp;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}
