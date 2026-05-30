# Installation Guide

## Prerequisites

- **Node.js 18+** — [Download](https://nodejs.org)
- **npm** (comes with Node.js)
- **Git** (for cloning)

## Installation

### From Source (Development)

```bash
# Clone the repository
git clone https://github.com/yourusername/copado-flow
cd copado-flow

# Install dependencies
npm install

# Build the project
npm run build

# Link globally (makes 'copado-flow' command available)
npm link
```

### Verify Installation

```bash
copado-flow --help
```

## Configuration

### 1. Authentication (Optional)

```bash
copado-flow auth login
```

This will prompt for:
- **Copado API Token** — For live API calls
- **Anthropic API Key** — For Claude NLP (fallback exists)
- **Copado Org URL** — Your Copado instance URL

### 2. Environment Variable (Alternative)

```bash
# Set Anthropic API key
export ANTHROPIC_API_KEY=sk-ant-your-key-here

# Or on Windows
set ANTHROPIC_API_KEY=sk-ant-your-key-here
```

### 3. Project Configuration

The `.copado-flow.json` file in your project root configures defaults:

```json
{
  "environment": {
    "default": "DEV",
    "available": ["DEV", "UAT", "STAGING", "PROD"]
  },
  "defaults": {
    "testSuite": "smoke"
  },
  "agent": {
    "model": "claude-sonnet-4-20250514"
  },
  "demo": {
    "enabled": false,
    "speed": 1
  }
}
```

## Offline Mode

copado-flow works fully offline with mock mode:

```bash
# Run demo (no API keys needed)
copado-flow demo

# Force mock mode for any command
copado-flow "deploy to UAT" --mock
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `command not found: copado-flow` | Run `npm link` in the project directory |
| `Claude API unavailable` | Set `ANTHROPIC_API_KEY` or use `--mock` flag |
| `copado-hx not found` | Expected — mock mode activates automatically |
| Build errors | Ensure Node.js 18+ and run `npm install` |

## MCP Server (Optional)

```bash
cd mcp
npm install
npm start
# Server runs on http://localhost:3100
```

## VS Code Extension (Optional)

```bash
cd extensions/vscode
npm install
npm run build
# Install the .vsix file in VS Code
```
