import type { Message, MessageContent, ToolResultContent } from '../model/types.js';

export class Conversation {
  private messages: Message[] = [];
  private turnCount: number = 0;

  addUserMessage(content: string): void {
    this.messages.push({
      role: 'user',
      content: [{ type: 'text', text: content }],
    });
  }

  addAssistantMessage(content: MessageContent[]): void {
    this.messages.push({ role: 'assistant', content });
    this.turnCount++;
  }

  addToolResults(results: ToolResultContent[]): void {
    this.messages.push({
      role: 'user',
      content: results,
    });
  }

  getMessages(): Message[] {
    return [...this.messages];
  }

  getTurnCount(): number {
    return this.turnCount;
  }

  getLastAssistantMessage(): Message | undefined {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      if (this.messages[i].role === 'assistant') return this.messages[i];
    }
    return undefined;
  }

  hasToolUseInLastMessage(): boolean {
    const last = this.getLastAssistantMessage();
    if (!last) return false;
    return last.content.some(c => c.type === 'tool_use');
  }

  clear(): void {
    this.messages = [];
    this.turnCount = 0;
  }

  toJSON(): { messages: Message[]; turnCount: number } {
    return { messages: this.messages, turnCount: this.turnCount };
  }

  static fromJSON(data: { messages?: Message[]; turnCount?: number }): Conversation {
    const conv = new Conversation();
    conv.messages = data.messages || [];
    conv.turnCount = data.turnCount || 0;
    return conv;
  }
}
