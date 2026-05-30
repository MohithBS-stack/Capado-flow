# Demo Script for Judges

**Total demo time: 10 minutes**

---

## Minute 0-1: Setup & Context

> "Hi judges! I'm going to show you copado-flow — the AI-powered CLI that lets developers ship Salesforce code without memorizing commands or opening browser tabs."
>
> "Watch this: I'm going to go from feature branch to production in under 5 minutes using only natural language."

**Setup:**
```bash
cd copado-flow
npm install  # Already done
copado-flow --help  # Show available commands
```

---

## Minute 1-3: The Magic Moment

**Type this command live:**
```bash
copado-flow "I finished the lead scoring feature, ship it to production"
```

**Point out:**
1. The AI-generated execution plan (8 steps)
2. The live pipeline visualization updating in real-time
3. The Build Agent consultation
4. The human approval checkpoint before PROD
5. The auto-generated release notes

**If no API key, use demo mode:**
```bash
copado-flow demo
```

---

## Minute 3-5: Error Recovery Demo

```bash
copado-flow demo --scenario debug
```

**Show the AI automatically:**
1. Detecting the test coverage failure
2. Consulting Release Agent for diagnosis
3. Suggesting a fix (generate test class)
4. Asking if you want to apply it
5. Auto-fixing and re-deploying successfully

---

## Minute 5-7: Agentic Integration (Track B)

> "Now here's the Track B magic: I'm going to control copado-flow from Cursor using only SKILL.md."

1. Open the repo in Cursor
2. Show `SKILL.md` — point out the 7 sections
3. In Cursor chat: "Deploy my lead scoring feature"
4. Cursor reads SKILL.md and calls copado-flow
5. Pipeline visualizes in terminal

**Alternative: Show MCP Server:**
```bash
cd mcp && npm start
# In another terminal:
curl http://localhost:3100/capabilities
curl -X POST http://localhost:3100/copado/test -H "Content-Type: application/json" -d '{"suite":"smoke"}'
```

---

## Minute 7-9: Technical Deep Dive

Show GitHub repo structure:
- `SKILL.md` — All 7 sections for Cursor/Claude Code
- `src/nlp/intent-parser.ts` — Claude Sonnet 4 function-calling
- `src/ui/PipelineFlow.tsx` — Ink/React visualization
- `src/engine/state-machine.ts` — Workflow state management
- `src/agents/copado-ai.ts` — 5-agent integration with mock mode
- `.copado-flow.json` — Configuration system

**Key technical highlights:**
- Event bus for decoupled architecture
- Recovery engine with checkpoint save/restore
- AES-256-GCM credential encryption
- Telemetry that NEVER collects secrets

---

## Minute 9-10: Closing

> "In summary:
> ✅ Track A: Built a working CLI (copado-hx core)
> ✅ Track B: Added AI orchestration + SKILL.md for Cursor
> ✅ Bonus: Live pipeline visualization
> ✅ Bonus: Natural language interface (no syntax to learn)
> ✅ Bonus: MCP Server for programmatic access
> ✅ Bonus: VS Code extension for IDE integration
>
> This is DevOps at the speed of thought. Thank you!"

---

## Quick Demo Commands

```bash
# Deploy demo (full pipeline)
copado-flow demo

# Debug demo (error recovery)
copado-flow demo --scenario debug

# Test demo (TDD workflow)
copado-flow demo --scenario test

# Fast mode
copado-flow demo --fast

# Context management
copado-flow context
copado-flow context set story US-1234
copado-flow context
```

---

## Fallback Plan

If something breaks during the demo:

1. **API key issues** → Use `--mock` flag or `demo` command
2. **Build errors** → Demo is pre-compiled, use `node dist/commands/demo.js`
3. **Terminal rendering** → Use Windows Terminal for best results
4. **Network issues** → Demo works fully offline
