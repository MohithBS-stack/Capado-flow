// ─────────────────────────────────────────────
// copado-flow — Configuration System
// ─────────────────────────────────────────────
// Auto-loads .copado-flow.json config file.
// Supports environment, defaults, agent, pipeline,
// workspace, telemetry, and demo settings.

import * as fs from "fs";
import * as path from "path";
import { CopadoFlowConfig } from "../types";

const CONFIG_FILENAME = ".copado-flow.json";

const DEFAULT_CONFIG: CopadoFlowConfig = {
  environment: {
    default: "DEV",
    available: ["DEV", "UAT", "STAGING", "PROD"],
  },
  defaults: {
    pipeline: undefined,
    userStory: undefined,
    testSuite: "smoke",
  },
  agent: {
    model: "claude-sonnet-4-20250514",
    maxTokens: 2000,
    temperature: 0.3,
  },
  pipeline: {
    environments: ["DEV", "UAT", "PROD"],
  },
  workspace: {
    root: process.cwd(),
    sessionDir: ".copado-flow",
  },
  telemetry: {
    enabled: true,
    endpoint: undefined,
  },
  demo: {
    enabled: false,
    speed: 1,
  },
};

/**
 * Load configuration from .copado-flow.json.
 * Falls back to defaults if file doesn't exist.
 */
export function loadConfig(projectRoot?: string): CopadoFlowConfig {
  const root = projectRoot || process.cwd();
  const configPath = path.join(root, CONFIG_FILENAME);

  try {
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, "utf-8");
      const userConfig = JSON.parse(raw);

      // Deep merge with defaults
      return deepMerge(DEFAULT_CONFIG, userConfig);
    }
  } catch (err: any) {
    console.warn(`⚠️  Failed to load config: ${err.message}. Using defaults.`);
  }

  return { ...DEFAULT_CONFIG };
}

/**
 * Save configuration to .copado-flow.json.
 */
export function saveConfig(
  config: Partial<CopadoFlowConfig>,
  projectRoot?: string
): void {
  const root = projectRoot || process.cwd();
  const configPath = path.join(root, CONFIG_FILENAME);

  try {
    const existing = loadConfig(root);
    const merged = deepMerge(existing, config);

    fs.writeFileSync(configPath, JSON.stringify(merged, null, 2));
  } catch (err: any) {
    console.error(`❌ Failed to save config: ${err.message}`);
  }
}

/**
 * Get a specific config value by dot-notation key.
 */
export function getConfigValue(key: string, projectRoot?: string): any {
  const config = loadConfig(projectRoot) as any;
  const parts = key.split(".");

  let current = config;
  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }

  return current;
}

/**
 * Generate a default config file.
 */
export function initConfig(projectRoot?: string): string {
  const root = projectRoot || process.cwd();
  const configPath = path.join(root, CONFIG_FILENAME);

  if (fs.existsSync(configPath)) {
    return configPath; // Don't overwrite
  }

  const configToWrite: CopadoFlowConfig = {
    environment: {
      default: "DEV",
      available: ["DEV", "UAT", "STAGING", "PROD"],
    },
    defaults: {
      testSuite: "smoke",
    },
    agent: {
      model: "claude-sonnet-4-20250514",
      maxTokens: 2000,
    },
    pipeline: {
      environments: ["DEV", "UAT", "PROD"],
    },
    telemetry: {
      enabled: true,
    },
    demo: {
      enabled: false,
      speed: 1,
    },
  };

  fs.writeFileSync(configPath, JSON.stringify(configToWrite, null, 2));
  return configPath;
}

/**
 * Deep merge two objects. Source overrides target.
 */
function deepMerge(target: any, source: any): any {
  const result = { ...target };

  for (const key of Object.keys(source)) {
    if (
      source[key] !== null &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === "object"
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }

  return result;
}
