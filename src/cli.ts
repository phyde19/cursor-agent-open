#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

import { Orchestrator, OrchestratorConfig } from './agent/orchestrator.js';
import { createProvider, ModelProviderConfig } from './model/provider.js';
import type { AgentMode } from './agent/modes.js';

const program = new Command();

program
  .name('cursor-agent')
  .description('Open-source Cursor-style agent system - a hobby reimplementation')
  .version('0.1.0');

program
  .command('run')
  .description('Run the agent with a prompt')
  .option('-p, --prompt <text>', 'The prompt to send to the agent')
  .option('-f, --file <path>', 'Read prompt from a file')
  .option('-m, --mode <mode>', 'Agent mode: agent, plan, ask, debug', 'agent')
  .option('--model <name>', 'Model name', 'claude-sonnet-4-6')
  .option('--provider <type>', 'Model provider: anthropic, openai', 'anthropic')
  .option('--api-key <key>', 'API key (or set ANTHROPIC_API_KEY / OPENAI_API_KEY env var)')
  .option('--base-url <url>', 'Custom API base URL')
  .option('--max-tokens <n>', 'Max output tokens', '16384')
  .option('--max-turns <n>', 'Max agent turns', '50')
  .option('-w, --workspace <path>', 'Workspace path', process.cwd())
  .option('-v, --verbose', 'Verbose output (show thinking, tool details)')
  .option('-i, --interactive', 'Interactive mode (multi-turn conversation)')
  .action(async (opts) => {
    try {
      let apiKey = opts.apiKey;
      if (!apiKey) {
        apiKey = opts.provider === 'openai'
          ? process.env.OPENAI_API_KEY
          : process.env.ANTHROPIC_API_KEY;
      }
      if (!apiKey) {
        console.error(chalk.red('Error: No API key provided. Use --api-key or set ANTHROPIC_API_KEY/OPENAI_API_KEY env var.'));
        process.exit(1);
      }

      let prompt = opts.prompt;
      if (opts.file) {
        prompt = await readFile(resolve(opts.file), 'utf-8');
      }
      if (!prompt && !opts.interactive) {
        console.error(chalk.red('Error: No prompt provided. Use --prompt, --file, or --interactive.'));
        process.exit(1);
      }

      const providerConfig: ModelProviderConfig = {
        apiKey,
        baseUrl: opts.baseUrl,
        modelName: opts.model,
        maxTokens: parseInt(opts.maxTokens),
      };
      const provider = createProvider(providerConfig, opts.provider);

      const orchConfig: OrchestratorConfig = {
        mode: opts.mode as AgentMode,
        maxTurns: parseInt(opts.maxTurns),
        workspacePath: resolve(opts.workspace),
        verbose: opts.verbose || false,
      };
      const orchestrator = new Orchestrator(provider, orchConfig);

      if (opts.interactive) {
        await runInteractive(orchestrator);
      } else {
        console.log(chalk.dim('─'.repeat(60)));
        console.log(chalk.dim(`Mode: ${opts.mode} | Model: ${opts.model} | Provider: ${opts.provider}`));
        console.log(chalk.dim('─'.repeat(60)));
        console.log();
        
        await orchestrator.run(prompt!);
        console.log();
      }
    } catch (err: any) {
      console.error(chalk.red(`Fatal error: ${err.message}`));
      if (opts.verbose) console.error(err.stack);
      process.exit(1);
    }
  });

async function runInteractive(orchestrator: Orchestrator): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log(chalk.bold('\nCursor Agent (Open) - Interactive Mode'));
  console.log(chalk.dim('Type your message. Use /quit to exit, /mode <mode> to switch modes.\n'));

  const askQuestion = (): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(chalk.green('> '), (answer) => resolve(answer));
    });
  };

  while (true) {
    const input = await askQuestion();
    
    if (input.trim() === '/quit' || input.trim() === '/exit') {
      console.log(chalk.dim('Goodbye.'));
      break;
    }
    
    if (input.trim().startsWith('/mode ')) {
      const newMode = input.trim().split(' ')[1] as AgentMode;
      console.log(chalk.dim(`Switching to ${newMode} mode...`));
      continue;
    }
    
    if (!input.trim()) continue;
    
    console.log();
    await orchestrator.run(input);
    console.log('\n');
  }

  rl.close();
}

program
  .command('info')
  .description('Show information about the agent system')
  .action(() => {
    console.log(chalk.bold('Cursor Agent (Open) v0.1.0'));
    console.log();
    console.log('A hobby reimplementation of a Cursor-style agent system,');
    console.log('built from scratch, inspired by how Cursor agents work.');
    console.log();
    console.log(chalk.dim('Architecture:'));
    console.log('  System Prompt  → Behavioral contract with the model');
    console.log('  Tool Defs      → JSON schemas sent as model tools');
    console.log('  Model Provider → Anthropic/OpenAI API adapter');
    console.log('  Orchestrator   → Core loop: prompt → model → tools → repeat');
    console.log('  Tool Registry  → Maps tool names to execution handlers');
    console.log('  Conversation   → Message history and state tracking');
    console.log();
    console.log(chalk.dim('Modes: agent (full), plan (read-only design), ask (read-only Q&A), debug (investigation)'));
  });

program.parse();
