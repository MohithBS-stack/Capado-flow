// ─────────────────────────────────────────────
// copado-flow — Progress Bar Component
// ─────────────────────────────────────────────

import React from "react";
import { Box, Text } from "ink";

interface ProgressBarProps {
  progress: number;
  width?: number;
  label?: string;
  showPercentage?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  width = 20,
  label,
  showPercentage = true,
}) => {
  const clamped = Math.min(100, Math.max(0, progress));
  const filled = Math.floor((clamped / 100) * width);
  const empty = width - filled;

  const color =
    clamped >= 100 ? "green" :
    clamped >= 50 ? "yellow" : "cyan";

  return (
    <Box>
      {label && <Text dimColor>{label}: </Text>}
      <Text color={color}>{"█".repeat(filled)}</Text>
      <Text color="gray">{"░".repeat(empty)}</Text>
      {showPercentage && <Text> {clamped}%</Text>}
    </Box>
  );
};

// ── Test Execution Display ──

interface TestExecutionProps {
  suiteName: string;
  progress: number;
  tests: Array<{
    name: string;
    status: "pending" | "running" | "passed" | "failed" | "skipped";
  }>;
}

export const TestExecution: React.FC<TestExecutionProps> = ({
  suiteName,
  progress,
  tests,
}) => {
  return (
    <Box borderStyle="round" borderColor="cyan" paddingX={2} paddingY={1} flexDirection="column">
      <Text bold>🧪 Test Execution</Text>
      <Text> </Text>
      <Text>Suite: {suiteName}</Text>
      <ProgressBar progress={progress} label="Status" />
      <Text> </Text>
      {tests.map((test, i) => {
        const icon =
          test.status === "passed" ? "✓" :
          test.status === "failed" ? "✗" :
          test.status === "running" ? "⟳" :
          test.status === "skipped" ? "⊘" : "○";

        const color =
          test.status === "passed" ? "green" :
          test.status === "failed" ? "red" :
          test.status === "running" ? "yellow" : "gray";

        return (
          <Text key={i}>
            <Text color={color}>[{icon}] </Text>
            <Text>{test.name}</Text>
          </Text>
        );
      })}
    </Box>
  );
};

// ── Step Progress ──

interface StepProgressProps {
  steps: Array<{
    description: string;
    status: "pending" | "running" | "completed" | "failed" | "skipped";
  }>;
  current: number;
}

export const StepProgress: React.FC<StepProgressProps> = ({ steps, current }) => {
  return (
    <Box flexDirection="column" marginY={1}>
      <Text bold>📋 Execution Plan</Text>
      <Text> </Text>
      {steps.map((step, i) => {
        const icon =
          step.status === "completed" ? "✓" :
          step.status === "running" ? "⟳" :
          step.status === "failed" ? "✗" :
          step.status === "skipped" ? "⊘" : "○";

        const color =
          step.status === "completed" ? "green" :
          step.status === "running" ? "yellow" :
          step.status === "failed" ? "red" : "gray";

        return (
          <Text key={i}>
            <Text color={color}> {i + 1}. [{icon}] </Text>
            <Text color={i === current ? "white" : "gray"}>{step.description}</Text>
          </Text>
        );
      })}
    </Box>
  );
};
