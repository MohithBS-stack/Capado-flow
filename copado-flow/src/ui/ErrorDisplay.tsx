// ─────────────────────────────────────────────
// copado-flow — Error Display Component
// ─────────────────────────────────────────────
// Renders error diagnosis with root cause,
// suggested fixes, and interactive actions.

import React from "react";
import { Box, Text } from "ink";

interface ErrorDisplayProps {
  error: string;
  step?: string;
  rootCause?: string;
  agent?: string;
  suggestedFixes?: string[];
  canAutoFix?: boolean;
  severity?: "low" | "medium" | "high" | "critical";
}

export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({
  error,
  step,
  rootCause,
  agent,
  suggestedFixes = [],
  canAutoFix = false,
  severity = "medium",
}) => {
  const severityColor =
    severity === "critical" ? "red" :
    severity === "high" ? "red" :
    severity === "medium" ? "yellow" : "gray";

  return (
    <Box borderStyle="round" borderColor="red" paddingX={2} paddingY={1} flexDirection="column">
      <Text bold color="red">❌ Error Detected</Text>

      {step && (
        <Text>
          <Text dimColor>Step: </Text>
          <Text>{step}</Text>
        </Text>
      )}

      <Text> </Text>
      <Text color={severityColor}>
        <Text bold>Severity: </Text>
        {severity.toUpperCase()}
      </Text>

      <Text> </Text>
      <Text>
        <Text color="red">Error: </Text>
        <Text>{error}</Text>
      </Text>

      {rootCause && (
        <>
          <Text> </Text>
          <Text>
            <Text color="yellow">🔍 Root cause: </Text>
            <Text>{rootCause}</Text>
          </Text>
          {agent && (
            <Text dimColor>   (Diagnosed by {agent} agent)</Text>
          )}
        </>
      )}

      {suggestedFixes.length > 0 && (
        <>
          <Text> </Text>
          <Text bold color="cyan">💡 Suggested fixes:</Text>
          {suggestedFixes.map((fix, i) => (
            <Text key={i}>   {i + 1}. {fix}</Text>
          ))}
        </>
      )}

      {canAutoFix && (
        <>
          <Text> </Text>
          <Text color="green">   ⚡ Auto-fix available for this error</Text>
        </>
      )}
    </Box>
  );
};

// ── Inline Error Banner ──

interface ErrorBannerProps {
  message: string;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message }) => {
  return (
    <Box marginY={1}>
      <Text color="red" bold>❌ </Text>
      <Text color="red">{message}</Text>
    </Box>
  );
};

// ── Warning Banner ──

interface WarningBannerProps {
  message: string;
}

export const WarningBanner: React.FC<WarningBannerProps> = ({ message }) => {
  return (
    <Box marginY={1}>
      <Text color="yellow" bold>⚠️  </Text>
      <Text color="yellow">{message}</Text>
    </Box>
  );
};
