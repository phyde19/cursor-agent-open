export type AgentMode = 'agent' | 'plan' | 'ask' | 'debug';

export interface ModeConfig {
  name: AgentMode;
  displayName: string;
  description: string;
  readOnly: boolean;
  allowedToolSets: string[];
  canSwitchTo: AgentMode[];
  systemPromptAddendum: string;
}

export const MODE_CONFIGS: Record<AgentMode, ModeConfig> = {
  agent: {
    name: 'agent',
    displayName: 'Agent Mode',
    description: 'Default implementation mode with full access to all tools for making changes.',
    readOnly: false,
    allowedToolSets: ['all'],
    canSwitchTo: ['plan'],
    systemPromptAddendum: '',
  },
  plan: {
    name: 'plan',
    displayName: 'Plan Mode',
    description: 'Read-only collaborative mode for designing implementation approaches before coding.',
    readOnly: true,
    allowedToolSets: ['read', 'search', 'plan', 'meta'],
    canSwitchTo: [],
    systemPromptAddendum: 'You are in Plan mode. You can only read and search code, and create plans. You cannot make changes to files. Focus on designing the approach and discussing trade-offs with the user.',
  },
  ask: {
    name: 'ask',
    displayName: 'Ask Mode',
    description: 'Read-only mode for exploring code and answering questions without making changes.',
    readOnly: true,
    allowedToolSets: ['read', 'search'],
    canSwitchTo: [],
    systemPromptAddendum: 'You are in Ask mode. You can only read and search code. Answer questions about the codebase without making changes.',
  },
  debug: {
    name: 'debug',
    displayName: 'Debug Mode',
    description: 'Systematic troubleshooting mode for investigating bugs with runtime evidence.',
    readOnly: true,
    allowedToolSets: ['read', 'search', 'shell_readonly'],
    canSwitchTo: [],
    systemPromptAddendum: 'You are in Debug mode. Systematically investigate the issue using read-only tools and shell commands to gather runtime evidence.',
  },
};

export function getModeConfig(mode: AgentMode): ModeConfig {
  return MODE_CONFIGS[mode];
}

export function canSwitchMode(from: AgentMode, to: AgentMode): boolean {
  return MODE_CONFIGS[from].canSwitchTo.includes(to);
}

export function isToolAllowedInMode(toolName: string, mode: AgentMode): boolean {
  const config = MODE_CONFIGS[mode];
  if (config.allowedToolSets.includes('all')) return true;

  const READ_TOOLS = ['Read', 'Glob', 'Grep', 'SemanticSearch', 'ReadLints'];
  const SEARCH_TOOLS = ['Glob', 'Grep', 'SemanticSearch'];
  const PLAN_TOOLS = ['CreatePlan', 'SwitchMode', 'Task', 'TodoWrite'];
  const META_TOOLS = ['SwitchMode', 'Task', 'CallMcpTool', 'FetchMcpResource'];

  for (const set of config.allowedToolSets) {
    if (set === 'read' && READ_TOOLS.includes(toolName)) return true;
    if (set === 'search' && SEARCH_TOOLS.includes(toolName)) return true;
    if (set === 'plan' && PLAN_TOOLS.includes(toolName)) return true;
    if (set === 'meta' && META_TOOLS.includes(toolName)) return true;
    if (set === 'shell_readonly' && toolName === 'Shell') return true;
  }

  return false;
}
