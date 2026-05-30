# copado-flow SKILL

## Identity

You have access to `copado-flow`, an AI-powered CLI that lets you control the entire Copado DevOps platform through natural language. Unlike traditional CLIs, you don't need to memorize commands—just tell it what you want in plain English.

copado-flow wraps `copado-hx` and adds:
- Natural language intent parsing (Claude Sonnet 4)
- Autonomous multi-step workflow execution
- Real-time pipeline visualization
- Intelligent error recovery via Copado AI agents
- Session persistence across CLI invocations

## Prerequisites

- `copado-flow` must be installed and authenticated (`copado-flow auth login`)
- User must have active Copado access with valid API credentials
- Current working directory should be a Salesforce project
- Node.js 18+ required
- (Optional) `ANTHROPIC_API_KEY` environment variable for Claude NLP

## How to Use copado-flow

### Basic Syntax

```bash
copado-flow "<natural language instruction>"
```

### Examples

```bash
copado-flow "deploy my feature to UAT"
copado-flow "why did my last deployment fail?"
copado-flow "generate tests for LeadScoring.cls and run them"
copado-flow "what's the status of US-1234?"
copado-flow "list my user stories"
copado-flow "promote US-1234 to production"
```

### Flags

- `--json` — Output raw JSON result
- `--mock` — Force mock mode (no real API calls)
- `--yes` / `-y` — Auto-approve all checkpoints (⚠️ dangerous)
- `--verbose` / `-v` — Show detailed intent parsing info

### Management Commands

```bash
copado-flow context              # Show current session
copado-flow context clear        # Reset session
copado-flow context set story US-1234  # Set active story
copado-flow auth login           # Configure credentials
copado-flow demo                 # Run offline demo
copado-flow demo --scenario debug  # Debug scenario demo
```

### What copado-flow Does Automatically

1. Parses your intent using Claude Sonnet 4 (or fallback regex patterns)
2. Generates an execution plan with estimated times
3. Shows you the plan and asks for approval
4. Executes each step with live progress updates
5. Pauses at human checkpoints (e.g., before PROD deploys)
6. Handles errors by consulting Copado AI agents
7. Persists session context for subsequent commands

## Workflow Playbooks

### Playbook: Full Story Delivery

**User says:** "ship my feature", "deploy to production", "promote US-1234"

**copado-flow will:**
1. Set context to current user story
2. Ask Build Agent what metadata to commit
3. Commit changes with auto-generated message
4. Promote to UAT with validation
5. Run smoke test suite
6. **STOP and ask for human approval**
7. Deploy to PROD (only if explicitly approved)
8. Generate release notes

### Playbook: Debug Failed Deployment

**User says:** "why did my deployment fail?", "what went wrong?"

**copado-flow will:**
1. Fetch latest job execution status
2. Consult Release Agent for error analysis
3. Present root cause and suggested fixes
4. Ask if you want to apply the fix automatically

### Playbook: Test-Driven Development

**User says:** "write a test for MyClass.cls"

**copado-flow will:**
1. Ask Test Agent to generate CRT QWord script
2. Show you the generated test
3. Ask if you want to run it
4. Execute test and show results with coverage

### Playbook: Status Check

**User says:** "what's the status?", "show pipeline"

**copado-flow will:**
1. Display current pipeline state (DEV → UAT → PROD)
2. Show active jobs and recent activity
3. Display test coverage metrics

### Playbook: Sprint Planning

**User says:** "list my stories", "any conflicts with US-1234?"

**copado-flow will:**
1. List user stories assigned to current developer
2. Consult Plan Agent for conflict detection
3. Suggest promotion order based on dependencies

## Guardrails — What copado-flow Will NEVER Do

🚫 Deploy to PROD without explicit human confirmation
🚫 Fabricate or guess user story IDs, environment names, or suite IDs
🚫 Run destructive operations in sequence without checkpoints
🚫 Log or expose API credentials in output or logs
🚫 Accept PROD deployments via MCP server (requires CLI)
🚫 Auto-approve checkpoints unless `--yes` flag is explicitly set

## When to Use copado-flow vs Direct copado-hx

Use `copado-flow` when:
- You want to describe what to do in natural language
- You need multi-step workflow automation
- You want live visualization of pipeline state
- You're unsure of the exact command syntax
- You want AI-assisted error recovery

Use `copado-hx` directly when:
- You know the exact command you need
- You're scripting in CI/CD (where NLP adds overhead)
- You need raw JSON output for programmatic parsing

## Output Parsing

copado-flow streams output in real-time with:
- Live pipeline flowchart (ASCII art)
- Progress bars for long-running operations
- Color-coded status messages (green=success, yellow=in-progress, red=failed)
- Structured final results

To get just the raw result, use the `--json` flag:

```bash
copado-flow "promote to UAT" --json
```

## Agent Persona Routing

copado-flow automatically routes to the appropriate Copado AI agent:
- **Plan Agent**: Story refinement, conflict detection, sprint planning
- **Build Agent**: Code generation, metadata analysis, commit advice
- **Test Agent**: Test script generation, coverage analysis, test execution
- **Release Agent**: Deployment orchestration, error diagnosis, rollback
- **Operate Agent**: Documentation, change management, post-deploy verification

You can override by being specific:

```bash
copado-flow "ask the build agent to review my apex class"
copado-flow "tell the test agent to check coverage for LeadScoring.cls"
```

## MCP Server

copado-flow includes an MCP server for programmatic access:

```bash
cd mcp && npm start
```

Endpoints:
- `GET /copado/story` — Current story
- `POST /copado/commit` — Commit changes
- `POST /copado/test` — Run tests
- `POST /copado/promote` — Promote to env
- `POST /copado/deploy` — Deploy to env (PROD blocked)
- `GET /copado/status` — Pipeline status

## Error Recovery

When a step fails, copado-flow:
1. Detects the failure and classifies severity
2. Consults the Release Agent for diagnosis
3. Presents root cause in human-readable format
4. Suggests concrete fixes (with auto-fix option when safe)
5. Offers retry, skip, fix, or abort options
6. Saves recovery checkpoints for workflow resumption
