// ─────────────────────────────────────────────
// copado-flow — VS Code Extension
// ─────────────────────────────────────────────
// Features: Story Explorer, Pipeline Dashboard,
// AI Chat, Deploy Actions, Notifications.
// Uses existing copado-flow backend via CLI.

import * as vscode from "vscode";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

// ── Activation ──

export function activate(context: vscode.ExtensionContext) {
  console.log("copado-flow extension activated");

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand("copado-flow.deploy", deployCommand),
    vscode.commands.registerCommand("copado-flow.promote", promoteCommand),
    vscode.commands.registerCommand("copado-flow.test", testCommand),
    vscode.commands.registerCommand("copado-flow.status", statusCommand),
    vscode.commands.registerCommand("copado-flow.chat", chatCommand),
    vscode.commands.registerCommand("copado-flow.demo", demoCommand)
  );

  // Register tree views
  const storyProvider = new StoryTreeProvider();
  const pipelineProvider = new PipelineTreeProvider();
  const actionsProvider = new ActionsTreeProvider();

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("copado-flow.stories", storyProvider),
    vscode.window.registerTreeDataProvider("copado-flow.pipeline", pipelineProvider),
    vscode.window.registerTreeDataProvider("copado-flow.actions", actionsProvider)
  );

  // Status bar item
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100
  );
  statusBarItem.text = "$(rocket) copado-flow";
  statusBarItem.command = "copado-flow.status";
  statusBarItem.tooltip = "Click to see pipeline status";
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);
}

export function deactivate() {}

// ── Commands ──

async function deployCommand() {
  const env = await vscode.window.showQuickPick(
    ["DEV", "UAT", "STAGING", "PROD"],
    { placeHolder: "Select target environment" }
  );

  if (!env) return;

  if (env === "PROD") {
    const confirm = await vscode.window.showWarningMessage(
      "Deploy to PROD? This requires human approval.",
      "Yes, Deploy",
      "Cancel"
    );
    if (confirm !== "Yes, Deploy") return;
  }

  runInTerminal(`copado-flow "deploy to ${env}"`);
}

async function promoteCommand() {
  const env = await vscode.window.showQuickPick(
    ["UAT", "STAGING", "PROD"],
    { placeHolder: "Promote to which environment?" }
  );

  if (!env) return;

  runInTerminal(`copado-flow "promote to ${env}"`);
}

async function testCommand() {
  const suite = await vscode.window.showQuickPick(
    ["smoke", "regression", "full"],
    { placeHolder: "Select test suite" }
  );

  if (!suite) return;

  runInTerminal(`copado-flow "run ${suite} tests"`);
}

async function statusCommand() {
  const terminal = getTerminal();
  terminal.sendText('copado-flow "what is the pipeline status" --mock');
  terminal.show();
}

async function chatCommand() {
  const input = await vscode.window.showInputBox({
    prompt: "What do you want copado-flow to do?",
    placeHolder: "e.g., ship my feature to UAT",
  });

  if (!input) return;

  runInTerminal(`copado-flow "${input}"`);
}

async function demoCommand() {
  const scenario = await vscode.window.showQuickPick(
    ["deploy", "debug", "test"],
    { placeHolder: "Select demo scenario" }
  );

  if (!scenario) return;

  runInTerminal(`copado-flow demo --scenario ${scenario}`);
}

// ── Tree Providers ──

class StoryTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(): vscode.TreeItem[] {
    return [
      createTreeItem("US-1234 — Lead Scoring Feature", "In Progress", "$(git-pull-request)"),
      createTreeItem("US-5678 — Lead Assignment Rules", "Draft", "$(git-pull-request)"),
      createTreeItem("US-9012 — Report Dashboard", "Ready to Promote", "$(git-pull-request)"),
    ];
  }
}

class PipelineTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(): vscode.TreeItem[] {
    return [
      createTreeItem("DEV", "Completed ✓", "$(check)"),
      createTreeItem("UAT", "In Progress ⟳", "$(sync~spin)"),
      createTreeItem("PROD", "Pending ○", "$(circle-outline)"),
    ];
  }
}

class ActionsTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(): vscode.TreeItem[] {
    const items = [
      createActionItem("Deploy to Environment", "copado-flow.deploy"),
      createActionItem("Promote User Story", "copado-flow.promote"),
      createActionItem("Run Tests", "copado-flow.test"),
      createActionItem("Pipeline Status", "copado-flow.status"),
      createActionItem("AI Chat", "copado-flow.chat"),
      createActionItem("Run Demo", "copado-flow.demo"),
    ];
    return items;
  }
}

// ── Helpers ──

function getTerminal(): vscode.Terminal {
  const existing = vscode.window.terminals.find(
    (t: vscode.Terminal) => t.name === "copado-flow"
  );
  if (existing) return existing;
  return vscode.window.createTerminal("copado-flow");
}

function runInTerminal(command: string): void {
  const terminal = getTerminal();
  terminal.sendText(command);
  terminal.show();
}

function createTreeItem(
  label: string,
  description: string,
  icon: string
): vscode.TreeItem {
  const item = new vscode.TreeItem(label);
  item.description = description;
  item.iconPath = new vscode.ThemeIcon(icon.replace("$(", "").replace(")", ""));
  return item;
}

function createActionItem(
  label: string,
  commandId: string
): vscode.TreeItem {
  const item = new vscode.TreeItem(label);
  item.command = {
    command: commandId,
    title: label,
  };
  item.iconPath = new vscode.ThemeIcon("play");
  return item;
}
