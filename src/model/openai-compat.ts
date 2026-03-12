import OpenAI from 'openai';
import type { ModelProvider, ModelProviderConfig } from './provider.js';
import type {
  Message,
  ModelResponse,
  StreamEvent,
  ToolDefinition,
  MessageContent,
  TextContent,
} from './types.js';

type ChatMessage = OpenAI.ChatCompletionMessageParam;
type ChatTool = OpenAI.ChatCompletionTool;

export class OpenAIProvider implements ModelProvider {
  private client: OpenAI;
  private modelName: string;
  private maxTokens: number;

  constructor(config: ModelProviderConfig) {
    this.client = new OpenAI({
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
    const chatMessages = this.convertMessages(params.systemPrompt, params.messages);
    const chatTools = this.convertTools(params.tools);

    const requestParams: OpenAI.ChatCompletionCreateParams = {
      model: this.modelName,
      max_tokens: this.maxTokens,
      messages: chatMessages,
      stream: true,
      ...(chatTools.length > 0 && { tools: chatTools }),
    };

    const resultContent: MessageContent[] = [];
    let stopReason: ModelResponse['stopReason'] = 'end_turn';
    let inputTokens = 0;
    let outputTokens = 0;

    const toolCalls = new Map<number, { id: string; name: string; arguments: string }>();
    let textAccumulator = '';

    const stream = await this.client.chat.completions.create(requestParams);

    for await (const chunk of stream) {
      const choice = chunk.choices?.[0];
      if (!choice) continue;

      const delta = choice.delta;

      if (delta?.content) {
        textAccumulator += delta.content;
        params.onStream?.({ type: 'text_delta', text: delta.content });
      }

      if (delta?.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index;
          if (!toolCalls.has(idx)) {
            toolCalls.set(idx, { id: tc.id ?? '', name: tc.function?.name ?? '', arguments: '' });
            params.onStream?.({
              type: 'tool_use_start',
              toolUse: {
                type: 'tool_use',
                id: tc.id ?? '',
                name: tc.function?.name ?? '',
              },
            });
          }
          const existing = toolCalls.get(idx)!;
          if (tc.id) existing.id = tc.id;
          if (tc.function?.name) existing.name = tc.function.name;
          if (tc.function?.arguments) {
            existing.arguments += tc.function.arguments;
            params.onStream?.({
              type: 'tool_use_delta',
              toolUse: { type: 'tool_use', id: existing.id, name: existing.name },
              text: tc.function.arguments,
            });
          }
        }
      }

      if (choice.finish_reason) {
        stopReason = this.mapFinishReason(choice.finish_reason);
      }

      if (chunk.usage) {
        inputTokens = chunk.usage.prompt_tokens ?? 0;
        outputTokens = chunk.usage.completion_tokens ?? 0;
      }
    }

    if (textAccumulator) {
      resultContent.push({ type: 'text', text: textAccumulator } as TextContent);
    }

    for (const [, tc] of [...toolCalls.entries()].sort(([a], [b]) => a - b)) {
      let parsedArgs: Record<string, any> = {};
      try {
        parsedArgs = JSON.parse(tc.arguments || '{}');
      } catch {
        // Malformed JSON — keep empty
      }
      resultContent.push({
        type: 'tool_use',
        id: tc.id,
        name: tc.name,
        input: parsedArgs,
      });
    }

    params.onStream?.({ type: 'message_complete' });

    return {
      content: resultContent,
      stopReason,
      usage: { inputTokens, outputTokens },
    };
  }

  private convertMessages(systemPrompt: string, messages: Message[]): ChatMessage[] {
    const result: ChatMessage[] = [];

    result.push({ role: 'system', content: systemPrompt });

    for (const msg of messages) {
      if (msg.role === 'system') {
        result.push({ role: 'system', content: this.flattenTextContent(msg.content) });
        continue;
      }

      if (msg.role === 'assistant') {
        const toolUseCalls = msg.content.filter((c) => c.type === 'tool_use');
        const textParts = msg.content.filter((c) => c.type === 'text');
        const textStr = textParts.map((c) => (c as TextContent).text).join('');

        if (toolUseCalls.length > 0) {
          result.push({
            role: 'assistant',
            content: textStr || null,
            tool_calls: toolUseCalls.map((c) => {
              const tu = c as import('./types.js').ToolUseContent;
              return {
                id: tu.id,
                type: 'function' as const,
                function: { name: tu.name, arguments: JSON.stringify(tu.input) },
              };
            }),
          });
        } else {
          result.push({ role: 'assistant', content: textStr });
        }
        continue;
      }

      // User messages: handle tool_result blocks as tool messages, rest as user content
      const toolResults = msg.content.filter((c) => c.type === 'tool_result');
      const otherContent = msg.content.filter((c) => c.type !== 'tool_result');

      for (const tr of toolResults) {
        const toolResult = tr as import('./types.js').ToolResultContent;
        result.push({
          role: 'tool',
          tool_call_id: toolResult.tool_use_id,
          content: toolResult.content,
        });
      }

      if (otherContent.length > 0) {
        result.push({
          role: 'user',
          content: this.flattenTextContent(otherContent),
        });
      }
    }

    return result;
  }

  private flattenTextContent(content: MessageContent[]): string {
    return content
      .map((c) => {
        if (c.type === 'text') return c.text;
        if (c.type === 'thinking') return '';
        return JSON.stringify(c);
      })
      .filter(Boolean)
      .join('\n');
  }

  private convertTools(tools: ToolDefinition[]): ChatTool[] {
    return tools.map((t) => ({
      type: 'function' as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.input_schema,
      },
    }));
  }

  private mapFinishReason(reason: string): ModelResponse['stopReason'] {
    switch (reason) {
      case 'stop':
        return 'end_turn';
      case 'tool_calls':
        return 'tool_use';
      case 'length':
        return 'max_tokens';
      default:
        return 'end_turn';
    }
  }
}
