# Security Practices

## Credential Storage

copado-flow uses **AES-256-GCM** encryption for credential storage:

- Credentials stored in `.copado-flow/credentials.enc`
- Encryption key derived from machine-specific identifiers (hostname, username)
- Never stored in plaintext
- No native OS keychain dependency (avoids build issues)

### What's Stored
- Copado API token
- Anthropic API key
- Copado Org URL

### What's NOT Stored
- Salesforce passwords
- OAuth refresh tokens (handled by Copado)
- Personal data

## Output Sanitization

All output is sanitized before display and logging:

| Pattern | Replacement |
|---------|-------------|
| `Bearer <token>` | `Bearer [REDACTED]` |
| `"api_key": "<value>"` | `"api_key": "[REDACTED]"` |
| `X-Authorization: <value>` | `X-Authorization: [REDACTED]` |
| `sk-ant-<key>` | `[REDACTED_ANTHROPIC_KEY]` |
| `"password": "<value>"` | `"password": "[REDACTED]"` |
| Connection strings | `[REDACTED_CONNECTION_STRING]` |

## Telemetry

- **Local-only** by default — no data sent externally
- Tracks: duration, errors, workflow success, agent usage
- **NEVER tracks**: passwords, tokens, API keys, credentials, session data
- Stored as JSONL files in `.copado-flow/telemetry/`
- Can be disabled: `"telemetry": { "enabled": false }` in `.copado-flow.json`

## Guardrails

### Production Deployments
- CLI: Always requires explicit human confirmation
- MCP: PROD deploy endpoint returns 403 Forbidden
- SKILL.md: Documents that PROD deploys require human approval

### Destructive Operations
- All multi-step workflows show plan before execution
- Checkpoints pause for approval at dangerous steps
- Rollback capability via recovery engine

### Data Validation
- Never fabricates user story IDs
- Never guesses environment names
- Asks clarifying questions when intent is ambiguous

## Environment Variables

| Variable | Security Note |
|----------|---------------|
| `ANTHROPIC_API_KEY` | Used for Claude API; never logged or stored in telemetry |

## Recommendations

1. Add `.copado-flow/` to `.gitignore` (contains credentials and session data)
2. Set `ANTHROPIC_API_KEY` via environment variable, not config file
3. Use `copado-flow auth login` for interactive credential setup
4. Review execution plans before approving (`--yes` flag bypasses this)
5. Never use `--yes` flag in production environments
