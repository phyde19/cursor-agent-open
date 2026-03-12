import Anthropic from '@anthropic-ai/sdk';
import type { ModelProvider, ModelProviderConfig } from './provider.js';
import type {
  Message,
  ModelResponse,
  StreamEvent,
  ToolDefinition,
  MessageContent,
  ToolUseContent,
  TextContent,
  ThinkingContent,
} from './types.js';

type AnthropicMessage = Anthropic.MessageParam;
type AnthropicContentBlock = Anthropic.ContentBlockParam;
type AnthropicTool = Anthropic.Tool;

export class AnthropicProvider implements ModelProvider {
  private client: Anthropic;
  private modelName: string;
  private maxTokens: number;

  constructor(config: ModelProviderConfig) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      ...(config.baseUrl && { baseURL: config.baseUrl }),
    });
    this.modelName = config.modelName;
    this.maxTokens = config.maxTokens;
  }

  async sendMessage(params: {
    systemPrompt: string;
    messages: Message[];
    tools: ToolDefinition[];
    onStream?: (event: StreamEvent) => void;
  }): Promise<ModelResponse> {
    const anthropicMessages = this.convertMessages(params.messages);
    const anthropicTools = this.convertTools(params.tools);
    const useThinking = this.modelName.includes('thinking');

    const requestParams: Anthropic.MessageCreateParams = {
      model: this.modelName,
      max_tokens: this.maxTokens,
      system: params.systemPrompt,
      messages: anthropicMessages,
      ...(anthropicTools.length > 0 && { tools: anthropicTools }),
      ...(useThinking && {
        thinking: { type: 'enabled' as const, budget_tokens: Math.floor(this.maxTokens * 0.8) },
      }),
    };

    const stream = this.client.messages.stream(requestParams);

    for await (const event of stream) {
      switch (event.type) {
        case 'content_block_start': {
          const block = event.content_block as any;
          if (block.type === 'tool_use') {
            params.onStream?.({
              type: 'tool_use_start',
              toolUse: { type: 'tool_use', id: block.id, name: block.name },
            });
          }
          break;
        }
        case 'content_block_delta': {
          const delta = event.delta as any;
          if (delta.type === 'text_delta') {
            params.onStream?.({ type: 'text_delta', text: delta.text });
          } else if (delta.type === 'thinking_delta') {
            params.onStream?.({ type: 'thinking_delta', text: delta.thinking });
          }
          break;
        }
      }
    }

    const finalMessage = await stream.finalMessage();

    const resultContent: MessageContent[] = [];
    for (const block of finalMessage.content) {
      if (block.type === 'text') {
        resultContent.push({ type: 'text', text: block.text });
      } else if (block.type === 'tool_use') {
        resultContent.push({
          type: 'tool_use',
          id: block.id,
          name: block.name,
          input: block.input as Record<string, any>,
        });
      } else if (block.type === 'thinking' && 'thinking' in block) {
        resultContent.push({
          type: 'thinking',
          thinking: (block as any).thinking,
        });
      }
    }

    const stopReason = this.mapStopReason(finalMessage.stop_reason ?? 'end_turn');

    params.onStream?.({ type: 'message_complete' });

    return {
      content: resultContent,
      stopReason,
      usage: {
        inputTokens: finalMessage.usage?.input_tokens ?? 0,
        outputTokens: finalMessage.usage?.output_tokens ?? 0,
      },
    };
  }

  private convertMessages(messages: Message[]): AnthropicMessage[] {
    return messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content.map((c) => this.convertContentBlock(c)),
      }));
  }

  private convertContentBlock(block: MessageContent): AnthropicContentBlock {
    switch (block.type) {
      case 'text':
        return { type: 'text', text: block.text };
      case 'tool_use':
        return {
          type: 'tool_use',
          id: block.id,
          name: block.name,
          input: block.input,
        };
      case 'tool_result':
        return {
          type: 'tool_result',
          tool_use_id: block.tool_use_id,
          content: block.content,
          ...(block.is_error !== undefined && { is_error: block.is_error }),
        };
      case 'thinking':
        return { type: 'text', text: `<thinking>${block.thinking}</thinking>` };
      default:
        return { type: 'text', text: JSON.stringify(block) };
    }
  }

  private convertTools(tools: ToolDefinition[]): AnthropicTool[] {
    return tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.input_schema as Anthropic.Tool.InputSchema,
    }));
  }

  private mapStopReason(reason: string): ModelResponse['stopReason'] {
    switch (reason) {
      case 'end_turn':
        return 'end_turn';
      case 'tool_use':
        return 'tool_use';
      case 'max_tokens':
        return 'max_tokens';
      case 'stop_sequence':
        return 'stop_sequence';
      default:
        return 'end_turn';
    }
  }
}
