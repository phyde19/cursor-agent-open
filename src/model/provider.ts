import type { Message, ModelResponse, StreamEvent, ToolDefinition } from './types.js';
import { AnthropicProvider } from './anthropic.js';
import { OpenAIProvider } from './openai-compat.js';

export interface ModelProviderConfig {
  apiKey: string;
  baseUrl?: string;
  modelName: string;
  maxTokens: number;
}

export interface ModelProvider {
  sendMessage(params: {
    systemPrompt: string;
    messages: Message[];
    tools: ToolDefinition[];
    onStream?: (event: StreamEvent) => void;
  }): Promise<ModelResponse>;
}

export function createProvider(config: ModelProviderConfig, providerType: 'anthropic' | 'openai'): ModelProvider {
  if (providerType === 'anthropic') {
    return new AnthropicProvider(config);
  }
  return new OpenAIProvider(config);
}
