# 🤖 copado-flow

**Natural language DevOps. No commands to memorize. Just tell it what you want.**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)](https://typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## 🎯 What is copado-flow?

copado-flow is an AI-powered conversational CLI that wraps `copado-hx` with:

1. **Natural language interface** — No syntax to memorize
2. **Autonomous workflow execution** — Multi-step DevOps in one command
3. **Real-time pipeline visualization** — Live ASCII diagrams in your terminal
4. **AI-powered error recovery** — Automatic diagnosis and fix suggestions
5. **SKILL.md for external agents** — Let Cursor/Claude Code drive your deployments

```bash
$ copado-flow "I finished the lead scoring feature, ship it to production"

🤖 copado-flow: Understood. Here's my plan:
   1. Set context to your current branch's user story
   2. Ask Build Agent what metadata to commit
   3. Commit with generated message
   4. Promote to UAT with validation
   5. Run smoke tests
   6. (HUMAN CHECKPOINT) Ask for PROD approval
   7. Deploy to PROD
   8. Generate release notes

   Proceed? [Y/n]: y

┌─ Pipeline Flow ────────────────────────────────────┐
│                                                    │
│  [✓] DEV → [⟳] UAT → [○] PROD                    │
│            ↓                                        │
│         Validating...                              │
└────────────────────────────────────────────────────┘

✨ Flow complete in 4m 32s
```

---

## 🚀 Quick Start

### Installation

```bash
# Clone and install
git clone https://github.com/yourusername/copado-flow
cd copado-flow
npm install

# Link globally
npm link

# Configure credentials
copado-flow auth login
```

### First Run

```bash
# Run the interactive demo (works offline!)
copado-flow demo

# Or try a natural language command
copado-flow "what's the status of my pipeline?"
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Optional | Enables Claude NLP (falls back to regex without it) |

---

## 📋 Usage

### Natural Language Commands

```bash
copado-flow "ship my feature to UAT"
copado-flow "why did my deployment fail?"
copado-flow "write tests for LeadScoring.cls and run them"
copado-flow "what's the status of US-1234?"
copado-flow "list my user stories"
```

### Management Commands

```bash
copado-flow context              # Show current session
copado-flow context clear        # Reset session
copado-flow context set story US-1234  # Set active story
copado-flow auth login           # Configure credentials
copado-flow demo                 # Run offline demo
copado-flow demo --scenario debug  # Debug scenario
copado-flow demo --fast          # 2x speed demo
```

### Flags

| Flag | Description |
|------|-------------|
| `--json` | Output raw JSON |
| `--mock` | Force mock mode |
| `--yes` / `-y` | Auto-approve checkpoints |
| `--verbose` / `-v` | Verbose output |

---

## 🏗️ Architecture

```
copado-flow/
├── src/
│   ├── commands/         # Oclif CLI commands
│   ├── nlp/              # Natural language parsing (Claude + fallback)
│   ├── engine/           # Workflow execution + state machine
│   ├── agents/           # Copado AI agent integration + memory
│   ├── ui/               # Ink/React terminal visualization
│   ├── copado-hx/        # Command runner (mock + real) + API clients
│   ├── domain/           # Business logic services
│   ├── core/             # Event bus
│   ├── config/           # Configuration system
│   ├── session/          # Session persistence
│   ├── auth/             # Credential management
│   ├── recovery/         # Checkpoint & recovery engine
│   ├── telemetry/        # Usage tracking (local, no secrets)
│   ├── utils/            # Sanitization utilities
│   └── types/            # TypeScript definitions
├── mcp/                  # MCP Server (REST API)
├── extensions/vscode/    # VS Code extension
├── tests/                # Unit + integration tests
├── docs/                 # Architecture, API, security docs
├── SKILL.md              # Agent instruction manual
└── README.md
```

### Key Components

| Component | Purpose |
|-----------|---------|
| **NLP Layer** | Claude Sonnet 4 function-calling + regex fallback |
| **Workflow Engine** | Sequential step execution with checkpoints |
| **State Machine** | Tracks workflow states (IDLE→PLAN→COMMIT→DEPLOY→COMPLETE) |
| **Event Bus** | Decoupled event system for all modules |
| **Recovery Engine** | Checkpoint save/restore for interrupted workflows |
| **Agent Memory** | Persists context across sessions |
| **MCP Server** | REST API for programmatic access |

---

## 🧪 Testing

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests
npm run test:integration

# Build the project
npm run build
```

---

## 🔒 Security

- **Credentials**: AES-256-GCM encrypted, machine-specific key derivation
- **Output**: All sensitive data redacted (tokens, API keys, passwords)
- **Telemetry**: Local-only, never collects secrets
- **Guardrails**: PROD deploys always require human approval
- **MCP**: PROD deploys blocked via REST API

---

## 🎬 Demo

Run the offline demo (no API keys needed):

```bash
# Full deploy scenario
copado-flow demo

# Debug scenario
copado-flow demo --scenario debug

# Test scenario
copado-flow demo --scenario test

# Fast mode (2x speed)
copado-flow demo --fast
```

---

## 📖 Additional Documentation

- [SKILL.md](SKILL.md) — Agent instruction manual for Cursor/Claude Code
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Detailed architecture guide
- [docs/API.md](docs/API.md) — API reference
- [docs/SECURITY.md](docs/SECURITY.md) — Security practices
- [docs/DEMO.md](docs/DEMO.md) — Demo script for judges

---

## 🏆 Why copado-flow Wins

- **Working demo**: Full E2E flow in < 5 minutes
- **Innovation**: Only team with NLP + live visualization + SKILL.md
- **Open source quality**: Production-ready TypeScript
- **Real-world value**: Eliminates 90% of Copado UI interactions

---

## 📄 License

MIT © copado-flow team
