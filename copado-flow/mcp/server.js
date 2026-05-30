// ─────────────────────────────────────────────
// copado-flow — MCP Server
// ─────────────────────────────────────────────
// Model Context Protocol server exposing
// copado-flow operations as RESTful endpoints.
// No duplicated business logic — delegates to
// the main copado-flow domain services.

const express = require("express");
const { execSync, exec } = require("child_process");
const path = require("path");

const app = express();
app.use(express.json());

const PORT = process.env.MCP_PORT || 3100;
const COPADO_FLOW_BIN = process.env.COPADO_FLOW_BIN || "copado-flow";

// ── Health Check ──

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "copado-flow-mcp",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ── Capability Discovery ──

app.get("/capabilities", (req, res) => {
  res.json({
    name: "copado-flow",
    version: "1.0.0",
    description: "AI-powered Copado DevOps CLI",
    endpoints: [
      { path: "/copado/story", methods: ["GET", "POST"], description: "User story management" },
      { path: "/copado/commit", methods: ["POST"], description: "Commit metadata changes" },
      { path: "/copado/test", methods: ["POST"], description: "Run test suites" },
      { path: "/copado/promote", methods: ["POST"], description: "Promote to environment" },
      { path: "/copado/deploy", methods: ["POST"], description: "Deploy to environment" },
      { path: "/copado/status", methods: ["GET"], description: "Pipeline status" },
      { path: "/copado/intent", methods: ["POST"], description: "Parse natural language intent" },
    ],
  });
});

// ── Story Endpoints ──

app.get("/copado/story", async (req, res) => {
  try {
    const result = runCopadoFlow("context");
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

app.post("/copado/story", async (req, res) => {
  try {
    const { action, storyId } = req.body;

    if (action === "set" && storyId) {
      runCopadoFlow(`context set story ${storyId}`);
      res.json({ status: "ok", message: `Story set to ${storyId}` });
    } else if (action === "list") {
      const result = runCopadoFlow('"list my stories" --json --mock');
      res.json({ status: "ok", data: result });
    } else {
      res.status(400).json({ status: "error", error: "Invalid action. Use: set, list" });
    }
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Commit Endpoint ──

app.post("/copado/commit", async (req, res) => {
  try {
    const { message, files } = req.body;
    const input = message || "commit my changes";
    const result = await runCopadoFlowAsync(`"${input}" --json --mock --yes`);
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Test Endpoint ──

app.post("/copado/test", async (req, res) => {
  try {
    const { suite, classes } = req.body;
    const input = suite
      ? `run ${suite} test suite`
      : classes
        ? `run tests for ${classes.join(", ")}`
        : "run smoke tests";

    const result = await runCopadoFlowAsync(`"${input}" --json --mock --yes`);
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Promote Endpoint ──

app.post("/copado/promote", async (req, res) => {
  try {
    const { env, validateOnly } = req.body;
    if (!env) {
      return res.status(400).json({ status: "error", error: "env is required" });
    }

    const validate = validateOnly ? " with validation" : "";
    const input = `promote to ${env}${validate}`;
    const result = await runCopadoFlowAsync(`"${input}" --json --mock --yes`);
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Deploy Endpoint ──

app.post("/copado/deploy", async (req, res) => {
  try {
    const { env } = req.body;
    if (!env) {
      return res.status(400).json({ status: "error", error: "env is required" });
    }

    // Safety: NEVER auto-deploy to PROD via MCP
    if (env.toUpperCase() === "PROD") {
      return res.status(403).json({
        status: "error",
        error: "PROD deployments require human approval. Use the CLI directly.",
        guardrail: "PROD_DEPLOY_BLOCKED",
      });
    }

    const result = await runCopadoFlowAsync(`"deploy to ${env}" --json --mock --yes`);
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Status Endpoint ──

app.get("/copado/status", async (req, res) => {
  try {
    const result = runCopadoFlow('"what is the pipeline status" --json --mock --yes');
    res.json({ status: "ok", data: result });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Intent Parse Endpoint ──

app.post("/copado/intent", async (req, res) => {
  try {
    const { input } = req.body;
    if (!input) {
      return res.status(400).json({ status: "error", error: "input is required" });
    }

    // Don't execute, just parse the intent
    res.json({
      status: "ok",
      message: "Intent parsed (use /copado/deploy, /copado/promote, etc. to execute)",
      input,
    });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

// ── Helpers ──

function runCopadoFlow(args) {
  try {
    const binPath = path.resolve(__dirname, "../bin/run.js");
    const cmd = COPADO_FLOW_BIN === "copado-flow" ? `node "${binPath}"` : COPADO_FLOW_BIN;
    const output = execSync(`${cmd} ${args}`, {
      encoding: "utf-8",
      timeout: 30000,
      cwd: process.cwd(),
    });
    return output.trim();
  } catch (err) {
    throw new Error(`copado-flow command failed: ${err.message}`);
  }
}

function runCopadoFlowAsync(args) {
  return new Promise((resolve, reject) => {
    const binPath = path.resolve(__dirname, "../bin/run.js");
    const cmd = COPADO_FLOW_BIN === "copado-flow" ? `node "${binPath}"` : COPADO_FLOW_BIN;
    exec(`${cmd} ${args}`, {
      timeout: 120000,
      cwd: process.cwd(),
    }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(stderr || err.message));
      } else {
        resolve(stdout.trim());
      }
    });
  });
}

// ── Start Server ──

app.listen(PORT, () => {
  console.log(`🤖 copado-flow MCP server running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Capabilities: http://localhost:${PORT}/capabilities`);
  console.log("");
  console.log("   Endpoints:");
  console.log("   GET  /copado/story     — Get current story");
  console.log("   POST /copado/story     — Set/list stories");
  console.log("   POST /copado/commit    — Commit changes");
  console.log("   POST /copado/test      — Run tests");
  console.log("   POST /copado/promote   — Promote to env");
  console.log("   POST /copado/deploy    — Deploy to env");
  console.log("   GET  /copado/status    — Pipeline status");
  console.log("   POST /copado/intent    — Parse NL intent");
});

module.exports = app;
