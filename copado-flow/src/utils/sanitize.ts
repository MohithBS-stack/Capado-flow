// ─────────────────────────────────────────────
// copado-flow — Output Sanitizer
// ─────────────────────────────────────────────
// Redacts sensitive data from output and logs.

/**
 * Sanitize output text to remove sensitive data.
 * Covers: Bearer tokens, API keys, authorization headers,
 * passwords, connection strings, etc.
 */
export function sanitizeOutput(text: string): string {
  return text
    // Bearer tokens
    .replace(/Bearer [A-Za-z0-9_\-\.]+/g, "Bearer [REDACTED]")
    // API key values
    .replace(/"api_key":\s*"[^"]+"/g, '"api_key": "[REDACTED]"')
    .replace(/"apiKey":\s*"[^"]+"/g, '"apiKey": "[REDACTED]"')
    // Authorization headers
    .replace(/X-Authorization:\s*[^\s]+/g, "X-Authorization: [REDACTED]")
    .replace(/Authorization:\s*[^\s]+/g, "Authorization: [REDACTED]")
    // Anthropic API keys
    .replace(/sk-ant-[A-Za-z0-9_\-]+/g, "[REDACTED_ANTHROPIC_KEY]")
    // Generic API keys (common patterns)
    .replace(/[A-Za-z0-9]{32,64}(?=.*(?:key|token|secret|password))/gi, "[REDACTED]")
    // Password fields
    .replace(/"password":\s*"[^"]+"/g, '"password": "[REDACTED]"')
    // Connection strings
    .replace(/(?:mongodb|postgres|mysql|redis):\/\/[^\s]+/g, "[REDACTED_CONNECTION_STRING]")
    // Session tokens
    .replace(/sid=[A-Za-z0-9!]+/g, "sid=[REDACTED]");
}

/**
 * Sanitize an object by redacting sensitive keys.
 */
export function sanitizeObject(obj: Record<string, any>): Record<string, any> {
  const sensitiveKeys = [
    "password", "token", "secret", "api_key", "apiKey",
    "authorization", "credentials", "key", "accessToken",
    "refreshToken",
  ];

  const result: Record<string, any> = {};

  for (const [k, v] of Object.entries(obj)) {
    if (sensitiveKeys.some((sk) => k.toLowerCase().includes(sk))) {
      result[k] = "[REDACTED]";
    } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      result[k] = sanitizeObject(v);
    } else if (typeof v === "string") {
      result[k] = sanitizeOutput(v);
    } else {
      result[k] = v;
    }
  }

  return result;
}

/**
 * Create a safe log message that won't leak credentials.
 */
export function safeLog(...args: any[]): void {
  const sanitized = args.map((arg) => {
    if (typeof arg === "string") return sanitizeOutput(arg);
    if (typeof arg === "object") return sanitizeObject(arg);
    return arg;
  });

  console.log(...sanitized);
}
