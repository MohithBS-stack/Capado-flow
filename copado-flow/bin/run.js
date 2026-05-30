#!/usr/bin/env node

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const args = process.argv.slice(2);
const firstArg = args[0];

const subcommands = new Set(['context', 'demo', 'auth', 'help']);

// If first arg is not a subcommand and does not start with a flag, route directly to MainCommand
if (firstArg && !firstArg.startsWith('-') && !subcommands.has(firstArg)) {
  const { default: MainCommand } = await import('../dist/commands/index.js');
  try {
    await MainCommand.run(args);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
} else {
  const { execute } = await import('@oclif/core');
  await execute({ dir: join(__dirname, '..') });
}
