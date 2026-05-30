"use strict";
// ─────────────────────────────────────────────
// copado-flow — VS Code Extension
// ─────────────────────────────────────────────
// Features: Story Explorer, Pipeline Dashboard,
// AI Chat, Deploy Actions, Notifications.
// Uses existing copado-flow backend via CLI.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const child_process_1 = require("child_process");
const util_1 = require("util");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
// ── Activation ──
function activate(context) {
    console.log("copado-flow extension activated");
    // Register commands
    context.subscriptions.push(vscode.commands.registerCommand("copado-flow.deploy", deployCommand), vscode.commands.registerCommand("copado-flow.promote", promoteCommand), vscode.commands.registerCommand("copado-flow.test", testCommand), vscode.commands.registerCommand("copado-flow.status", statusCommand), vscode.commands.registerCommand("copado-flow.chat", chatCommand), vscode.commands.registerCommand("copado-flow.demo", demoCommand));
    // Register tree views
    const storyProvider = new StoryTreeProvider();
    const pipelineProvider = new PipelineTreeProvider();
    const actionsProvider = new ActionsTreeProvider();
    context.subscriptions.push(vscode.window.registerTreeDataProvider("copado-flow.stories", storyProvider), vscode.window.registerTreeDataProvider("copado-flow.pipeline", pipelineProvider), vscode.window.registerTreeDataProvider("copado-flow.actions", actionsProvider));
    // Status bar item
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.text = "$(rocket) copado-flow";
    statusBarItem.command = "copado-flow.status";
    statusBarItem.tooltip = "Click to see pipeline status";
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);
}
function deactivate() { }
// ── Commands ──
async function deployCommand() {
    const env = await vscode.window.showQuickPick(["DEV", "UAT", "STAGING", "PROD"], { placeHolder: "Select target environment" });
    if (!env)
        return;
    if (env === "PROD") {
        const confirm = await vscode.window.showWarningMessage("Deploy to PROD? This requires human approval.", "Yes, Deploy", "Cancel");
        if (confirm !== "Yes, Deploy")
            return;
    }
    runInTerminal(`copado-flow "deploy to ${env}"`);
}
async function promoteCommand() {
    const env = await vscode.window.showQuickPick(["UAT", "STAGING", "PROD"], { placeHolder: "Promote to which environment?" });
    if (!env)
        return;
    runInTerminal(`copado-flow "promote to ${env}"`);
}
async function testCommand() {
    const suite = await vscode.window.showQuickPick(["smoke", "regression", "full"], { placeHolder: "Select test suite" });
    if (!suite)
        return;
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
    if (!input)
        return;
    runInTerminal(`copado-flow "${input}"`);
}
async function demoCommand() {
    const scenario = await vscode.window.showQuickPick(["deploy", "debug", "test"], { placeHolder: "Select demo scenario" });
    if (!scenario)
        return;
    runInTerminal(`copado-flow demo --scenario ${scenario}`);
}
// ── Tree Providers ──
class StoryTreeProvider {
    getTreeItem(element) {
        return element;
    }
    getChildren() {
        return [
            createTreeItem("US-1234 — Lead Scoring Feature", "In Progress", "$(git-pull-request)"),
            createTreeItem("US-5678 — Lead Assignment Rules", "Draft", "$(git-pull-request)"),
            createTreeItem("US-9012 — Report Dashboard", "Ready to Promote", "$(git-pull-request)"),
        ];
    }
}
class PipelineTreeProvider {
    getTreeItem(element) {
        return element;
    }
    getChildren() {
        return [
            createTreeItem("DEV", "Completed ✓", "$(check)"),
            createTreeItem("UAT", "In Progress ⟳", "$(sync~spin)"),
            createTreeItem("PROD", "Pending ○", "$(circle-outline)"),
        ];
    }
}
class ActionsTreeProvider {
    getTreeItem(element) {
        return element;
    }
    getChildren() {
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
function getTerminal() {
    const existing = vscode.window.terminals.find((t) => t.name === "copado-flow");
    if (existing)
        return existing;
    return vscode.window.createTerminal("copado-flow");
}
function runInTerminal(command) {
    const terminal = getTerminal();
    terminal.sendText(command);
    terminal.show();
}
function createTreeItem(label, description, icon) {
    const item = new vscode.TreeItem(label);
    item.description = description;
    item.iconPath = new vscode.ThemeIcon(icon.replace("$(", "").replace(")", ""));
    return item;
}
function createActionItem(label, commandId) {
    const item = new vscode.TreeItem(label);
    item.command = {
        command: commandId,
        title: label,
    };
    item.iconPath = new vscode.ThemeIcon("play");
    return item;
}
//# sourceMappingURL=extension.js.map