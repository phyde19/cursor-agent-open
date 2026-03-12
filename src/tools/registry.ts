import { handleRead } from './read.js';
import { handleWrite } from './write.js';
import { handleStrReplace } from './str-replace.js';
import { handleDelete } from './delete.js';
import { handleShell } from './shell.js';
import { handleGrep } from './grep.js';
import { handleGlob } from './glob.js';
import { handleSemanticSearch } from './semantic-search.js';
import { handleReadLints } from './read-lints.js';
import { handleTodoWrite } from './todo-write.js';
import { handleAskQuestion } from './ask-question.js';
import { handleWebFetch } from './web-fetch.js';
import { handleWebSearch } from './web-search.js';
import { handleEditNotebook } from './edit-notebook.js';
import { handleGenerateImage } from './generate-image.js';
import { handleCreatePlan } from './create-plan.js';

export type ToolHandler = (input: Record<string, any>, workspacePath: string) => Promise<string>;

export const META_TOOLS = new Set(['SwitchMode', 'Task', 'CallMcpTool', 'FetchMcpResource']);

const TOOL_HANDLERS: Record<string, ToolHandler> = {
  Read: handleRead,
  Write: handleWrite,
  StrReplace: handleStrReplace,
  Delete: handleDelete,
  Shell: handleShell,
  Grep: handleGrep,
  Glob: handleGlob,
  SemanticSearch: handleSemanticSearch,
  ReadLints: handleReadLints,
  TodoWrite: handleTodoWrite,
  AskQuestion: handleAskQuestion,
  WebFetch: handleWebFetch,
  WebSearch: handleWebSearch,
  EditNotebook: handleEditNotebook,
  GenerateImage: handleGenerateImage,
  CreatePlan: handleCreatePlan,
};

export function getToolHandler(name: string): ToolHandler | undefined {
  return TOOL_HANDLERS[name];
}

export function getAllToolNames(): string[] {
  return Object.keys(TOOL_HANDLERS);
}
