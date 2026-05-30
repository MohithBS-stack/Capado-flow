# Architecture Guide

## System Overview

```
┌─────────────────────────────────────────────────────────┐
│                    copado-flow CLI                       │
│                                                         │
│  ┌────────────────┐      ┌──────────────────┐          │
│  │  NLP Layer     │─────→│  Workflow Engine  │          │
│  │  (Claude API)  │      │  (Orchestrator)   │          │
│  └────────────────┘      └──────────────────┘          │
│         │                         │                      │
│         │        ┌────────────────┤                      │
│         │        │                │                      │
│         │        ↓                ↓                      │
│         │ ┌─────────────┐ ┌─────────────────┐          │
│         │ │State Machine│ │ Command Runner   │          │
│         │ │             │ │ (copado-hx)      │          │
│         │ └─────────────┘ └─────────────────┘          │
│         │        │                │                      │
│         ↓        ↓                ↓                      │
│  ┌────────────────────────────────────────┐            │
│  │       Visualization Layer              │            │
│  │  (Ink + React Terminal Components)     │            │
│  └────────────────────────────────────────┘            │
│         │                                               │
│         ↓                                               │
│  ┌─────────────────────────────────────┐               │
│  │           Event Bus                  │               │
│  │  (Decoupled event system)           │               │
│  └─────────────────────────────────────┘               │
└─────────────────────────────────────────────────────────┘
         │              │              │
         ↓              ↓              ↓
┌─────────────┐ ┌──────────────┐ ┌──────────────┐
│ Copado AI   │ │ copado-hx    │ │ MCP Server   │
│ (5 Agents)  │ │ (Copado API) │ │ (REST API)   │
└─────────────┘ └──────────────┘ └──────────────┘
```

## Data Flow

1. **User Input** → NLP Layer parses natural language to structured Intent
2. **Intent** → Workflow Engine generates execution plan
3. **Plan** → User approves → Engine executes steps sequentially
4. **Each Step** → State Machine transitions → Event Bus notifies → UI updates
5. **Errors** → Error Handler diagnoses → Agent consulted → Fix suggested
6. **Results** → Agent Memory persists → Telemetry tracks → Session updated

## Module Dependency Graph

```
types/ ← (all modules depend on types)
  ↓
core/events ← (event bus used by most modules)
  ↓
config/ ← (config loaded at startup)
  ↓
auth/ ← (credentials for API access)
  ↓
session/ ← (session persistence)
  ↓
agents/ ← (AI agent communication)
  ↓
nlp/ ← (intent parsing)
  ↓
copado-hx/ ← (command execution)
  ↓
engine/ ← (workflow + state machine)
  ↓
domain/ ← (business logic orchestration)
  ↓
ui/ ← (terminal visualization)
  ↓
commands/ ← (CLI entry points)
```

## Key Design Decisions

### 1. Mock-First Architecture
All external dependencies (copado-hx, Copado API, Claude API) have mock implementations. This enables:
- Offline demo mode
- Fast development iteration
- Deterministic testing
- Graceful degradation when APIs are unavailable

### 2. Event-Driven Communication
The Event Bus enables loose coupling between modules. The UI, telemetry, and recovery engine all subscribe to events without the workflow engine knowing about them.

### 3. State Machine
The state machine tracks workflow progress independently of the workflow engine. This separation allows:
- State-based UI rendering
- Recovery from specific states
- Validation of transitions

### 4. Agent Memory
Persistent memory across CLI sessions enables context-aware interactions. The NLP layer uses this context to improve intent classification.

### 5. Fallback Patterns
Every external dependency has a fallback:
- Claude API → Regex pattern matching
- copado-hx CLI → Mock runner
- Copado AI Agents → Pre-built responses
- Credential keychain → Encrypted file storage
