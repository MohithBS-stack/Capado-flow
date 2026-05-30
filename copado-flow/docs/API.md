# API Reference

## CLI Commands

### Main Command
```bash
copado-flow "<natural language instruction>" [flags]
```

**Flags:**
| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--json` | boolean | false | Output raw JSON |
| `--mock` | boolean | false | Force mock mode |
| `--yes` / `-y` | boolean | false | Auto-approve checkpoints |
| `--verbose` / `-v` | boolean | false | Verbose output |

### Context Management
```bash
copado-flow context                    # Show session
copado-flow context clear              # Reset session
copado-flow context set story <id>     # Set active story
copado-flow context set pipeline <id>  # Set pipeline
copado-flow context set env <name>     # Set environment
copado-flow context set org <alias>    # Set org alias
```

### Authentication
```bash
copado-flow auth login                 # Interactive setup
copado-flow auth login --token <tok>   # With token
copado-flow auth login --anthropic-key <key>  # With API key
```

### Demo
```bash
copado-flow demo                       # Deploy scenario
copado-flow demo --scenario debug      # Debug scenario
copado-flow demo --scenario test       # Test scenario
copado-flow demo --fast                # 2x speed
```

---

## MCP Server API

Base URL: `http://localhost:3100`

### Health Check
```
GET /health
```
Response: `{ status: "ok", service: "copado-flow-mcp", version: "1.0.0" }`

### Capability Discovery
```
GET /capabilities
```
Returns list of available endpoints with descriptions.

### Story Management
```
GET /copado/story
POST /copado/story { action: "set", storyId: "US-1234" }
POST /copado/story { action: "list" }
```

### Commit Changes
```
POST /copado/commit { message: "feat: lead scoring" }
```

### Run Tests
```
POST /copado/test { suite: "smoke" }
POST /copado/test { classes: ["LeadScoring.cls"] }
```

### Promote
```
POST /copado/promote { env: "UAT", validateOnly: true }
```

### Deploy
```
POST /copado/deploy { env: "UAT" }
```
> ⚠️ PROD deployments are blocked via MCP (returns 403).

### Pipeline Status
```
GET /copado/status
```

### Parse Intent
```
POST /copado/intent { input: "deploy to UAT" }
```

---

## TypeScript API (Programmatic)

### Intent Parser
```typescript
import { parseIntent } from "copado-flow";

const intent = await parseIntent("ship to UAT");
// Returns: Intent { type, entities, steps, checkpoints }
```

### Workflow Executor
```typescript
import { WorkflowExecutor } from "copado-flow";

const executor = new WorkflowExecutor(intent, commandRunner);
const result = await executor.execute();
// Returns: { steps: StepResult[], duration: number }
```

### Event Bus
```typescript
import { eventBus } from "copado-flow";

eventBus.on("DEPLOY_COMPLETED", (event) => {
  console.log(`Deployed to ${event.payload.env}`);
});
```

### Agent Memory
```typescript
import { getAgentMemory } from "copado-flow";

const memory = getAgentMemory();
memory.setCurrentStory({ id: "US-1234", name: "Lead Scoring", status: "In Progress" });
const context = memory.buildContextSummary();
```

### Config
```typescript
import { loadConfig, saveConfig } from "copado-flow";

const config = loadConfig();
saveConfig({ demo: { enabled: true } });
```
