import { Conversation } from './conversation.js';
import { AgentMode, getModeConfig, isToolAllowedInMode, canSwitchMode } from './modes.js';
import type { ModelProvider } from '../model/provider.js';
import type { ToolUseContent, ToolResultContent, StreamEvent } from '../model/types.js';
import { getToolHandler, META_TOOLS } from '../tools/registry.js';
import { getToolDefinitions } from '../prompt/tool-definitions.js';
import { buildSystemPrompt, type SystemPromptParams } from '../prompt/system-prompt.js';
import chalk from 'chalk';

export interface OrchestratorConfig {
  mode: AgentMode;
  maxTurns: number;
  workspacePath: string;
  verbose: boolean;
}

export class Orchestrator {
  private conversation: Conversation;
  private mode: AgentMode;
  private config: OrchestratorConfig;
  private provider: ModelProvider;
  private systemPrompt: string;

  constructor(provider: ModelProvider, config: OrchestratorConfig) {
    this.provider = provider;
    this.config = config;
    this.mode = config.mode;
    this.conversation = new Conversation();
    this.systemPrompt = this.buildPrompt();
  }

  private buildPrompt(): string {
    const modeConfig = getModeConfig(this.mode);
    const params: SystemPromptParams = {
      osVersion: process.platform + ' ' + process.arch,
      shell: process.env.SHELL || 'bash',
      workspacePath: this.config.workspacePath,
      isGitRepo: false,
      todayDate: new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      mode: this.mode,
      openFiles: [],
      terminalsFolderPath: this.config.workspacePath + '/.cursor-agent/terminals',
      availableSkills: [],
      mcpServers: [],
      agentTranscriptsPath: this.config.workspacePath + '/.cursor-agent/agent-transcripts',
    };
    let prompt = buildSystemPrompt(params);
    if (modeConfig.systemPromptAddendum) {
      prompt += '\n\n' + modeConfig.systemPromptAddendum;
    }
    return prompt;
  }

  async run(userMessage: string): Promise<string> {
    this.conversation.addUserMessage(userMessage);

    let finalText = '';

    for (let turn = 0; turn < this.config.maxTurns; turn++) {
      const tools = getToolDefinitions(this.mode);

      if (this.config.verbose) {
        const msgs = this.conversation.getMessages();
        console.log(chalk.yellow(`\n--- Turn ${turn + 1}: Sending ${msgs.length} messages ---`));
        for (const m of msgs) {
          const types = m.content.map(c => c.type === 'tool_use' ? `tool_use(${(c as any).id})` : c.type === 'tool_result' ? `tool_result(${(c as any).tool_use_id})` : c.type);
          console.log(chalk.yellow(`  [${m.role}] content: [${types.join(', ')}]`));
        }
      }

      const response = await this.provider.sendMessage({
        systemPrompt: this.systemPrompt,
        messages: this.conversation.getMessages(),
        tools,
        onStream: (event) => this.handleStreamEvent(event),
      });

      this.conversation.addAssistantMessage(response.content);

      const textBlocks = response.content.filter(c => c.type === 'text') as { type: 'text'; text: string }[];
      finalText = textBlocks.map(b => b.text).join('\n');

      const toolUses = response.content.filter(c => c.type === 'tool_use') as ToolUseContent[];

      if (toolUses.length === 0) {
        break;
      }

      const results: ToolResultContent[] = [];
      for (const toolUse of toolUses) {
        const result = await this.executeTool(toolUse);
        results.push(result);
      }

      this.conversation.addToolResults(results);

      if (response.stopReason === 'end_turn') {
        break;
      }
    }

    return finalText;
  }

  private async executeTool(toolUse: ToolUseContent): Promise<ToolResultContent> {
    const { id, name, input } = toolUse;

    if (!isToolAllowedInMode(name, this.mode)) {
      return {
        type: 'tool_result',
        tool_use_id: id,
        content: `Error: Tool "${name}" is not available in ${this.mode} mode.`,
        is_error: true,
      };
    }

    if (META_TOOLS.has(name)) {
      return this.handleMetaTool(id, name, input);
    }

    const handler = getToolHandler(name);
    if (!handler) {
      return {
        type: 'tool_result',
        tool_use_id: id,
        content: `Error: Unknown tool "${name}"`,
        is_error: true,
      };
    }

    try {
      if (this.config.verbose) {
        console.log(chalk.dim(`  ⚙ ${name}(${JSON.stringify(input).slice(0, 100)}...)`));
      }
      const result = await handler(input, this.config.workspacePath);
      return { type: 'tool_result', tool_use_id: id, content: result };
    } catch (err: any) {
      return {
        type: 'tool_result',
        tool_use_id: id,
        content: `Error executing ${name}: ${err.message}`,
        is_error: true,
      };
    }
  }

  private handleMetaTool(id: string, name: string, input: Record<string, any>): ToolResultContent {
    switch (name) {
      case 'SwitchMode':
        return this.handleSwitchMode(id, input);
      case 'Task':
        return this.handleTask(id, input);
      case 'CallMcpTool':
      case 'FetchMcpResource':
        return {
          type: 'tool_result',
          tool_use_id: id,
          content: 'MCP tools are not available in standalone mode.',
          is_error: true,
        };
      default:
        return {
          type: 'tool_result',
          tool_use_id: id,
          content: `Unknown meta tool: ${name}`,
          is_error: true,
        };
    }
  }

  private handleSwitchMode(id: string, input: Record<string, any>): ToolResultContent {
    const targetMode = input.target_mode_id as AgentMode;
    if (!canSwitchMode(this.mode, targetMode)) {
      return {
        type: 'tool_result',
        tool_use_id: id,
        content: `Cannot switch from ${this.mode} to ${targetMode}.`,
        is_error: true,
      };
    }
    this.mode = targetMode;
    this.systemPrompt = this.buildPrompt();
    return {
      type: 'tool_result',
      tool_use_id: id,
      content: `Switched to ${targetMode} mode.`,
    };
  }

  private handleTask(id: string, input: Record<string, any>): ToolResultContent {
    return {
      type: 'tool_result',
      tool_use_id: id,
      content: `[Subagent task "${input.description}" would be spawned here. In standalone mode, subagents run as nested orchestrator calls. Prompt: ${(input.prompt || '').slice(0, 200)}...]`,
    };
  }

  private handleStreamEvent(event: StreamEvent): void {
    switch (event.type) {
      case 'text_delta':
        if (event.text) process.stdout.write(event.text);
        break;
      case 'thinking_delta':
        if (event.text && this.config.verbose) {
          process.stdout.write(chalk.dim(event.text));
        }
        break;
      case 'tool_use_start':
        if (event.toolUse?.name) {
          console.log(chalk.cyan(`\n⚙ Using tool: ${event.toolUse.name}`));
        }
        break;
      case 'error':
        console.error(chalk.red(`\nError: ${event.error}`));
        break;
    }
  }

  getMode(): AgentMode {
    return this.mode;
  }

  getConversation(): Conversation {
    return this.conversation;
  }
}
