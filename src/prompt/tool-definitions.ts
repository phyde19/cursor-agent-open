// ---------------------------------------------------------------------------
// Tool definitions sent to the model as JSON schemas in API requests.
// Reconstructed from live Cursor agent sessions.
// ---------------------------------------------------------------------------

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, any>;
    required: string[];
  };
}

type Mode = 'agent' | 'plan' | 'ask' | 'debug';

// ---------------------------------------------------------------------------
// Individual tool definitions
// ---------------------------------------------------------------------------

const Shell: ToolDefinition = {
  name: 'Shell',
  description:
    'Executes a given command in a shell session with optional foreground timeout. ' +
    'Use for terminal operations like git, npm, docker, etc. ' +
    'Do NOT use for file operations (reading, writing, editing, searching) — use specialized tools instead.',
  input_schema: {
    type: 'object',
    properties: {
      command: {
        description: 'The command to execute',
        type: 'string',
      },
      description: {
        description:
          'Clear, concise description of what this command does in 5-10 words',
        type: 'string',
      },
      working_directory: {
        description:
          'The absolute path to the working directory to execute the command in (defaults to current directory)',
        type: 'string',
      },
      block_until_ms: {
        description:
          'How long to block and wait for the command to complete before moving it to background (in milliseconds). Defaults to 30000ms (30 seconds). Set to 0 to immediately run the command in the background.',
        type: 'number',
      },
    },
    required: ['command'],
  },
};

const Read: ToolDefinition = {
  name: 'Read',
  description:
    'Reads a file from the local filesystem. Can optionally specify a line offset and limit for long files. ' +
    'Lines in the output are numbered starting at 1. Also supports reading image files (jpeg, png, gif, webp) and PDFs.',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        description: 'The absolute path of the file to read',
        type: 'string',
      },
      offset: {
        description:
          'The line number to start reading from. Positive values are 1-indexed from the start. Negative values count backwards from the end.',
        type: 'integer',
      },
      limit: {
        description: 'The number of lines to read.',
        type: 'integer',
      },
    },
    required: ['path'],
  },
};

const WriteFile: ToolDefinition = {
  name: 'Write',
  description:
    'Writes a file to the local filesystem. Overwrites the existing file if one exists at the provided path. ' +
    'Always prefer editing existing files over creating new ones.',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        description: 'The absolute path to the file to modify',
        type: 'string',
      },
      contents: {
        description: 'The contents to write to the file',
        type: 'string',
      },
    },
    required: ['path', 'contents'],
  },
};

const StrReplace: ToolDefinition = {
  name: 'StrReplace',
  description:
    'Performs exact string replacements in files. The edit will fail if old_string is not unique in the file. ' +
    'Use replace_all for renaming variables or replacing all occurrences.',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        description: 'The absolute path to the file to modify',
        type: 'string',
      },
      old_string: {
        description: 'The text to replace',
        type: 'string',
      },
      new_string: {
        description:
          'The text to replace it with (must be different from old_string)',
        type: 'string',
      },
      replace_all: {
        description:
          'Replace all occurrences of old_string (default false)',
        type: 'boolean',
      },
    },
    required: ['path', 'old_string', 'new_string'],
  },
};

const DeleteFile: ToolDefinition = {
  name: 'Delete',
  description:
    'Deletes a file at the specified path. The operation will fail gracefully if the file does not exist, ' +
    'is rejected for security reasons, or cannot be deleted.',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        description: 'The absolute path of the file to delete',
        type: 'string',
      },
    },
    required: ['path'],
  },
};

const Glob: ToolDefinition = {
  name: 'Glob',
  description:
    'Search for files matching a glob pattern. Works fast with codebases of any size. ' +
    'Returns matching file paths sorted by modification time.',
  input_schema: {
    type: 'object',
    properties: {
      glob_pattern: {
        description:
          'The glob pattern to match files against. Patterns not starting with "**/" are automatically prepended with "**/" to enable recursive searching.',
        type: 'string',
      },
      target_directory: {
        description:
          'Absolute path to directory to search for files in. Defaults to workspace root.',
        type: 'string',
      },
    },
    required: ['glob_pattern'],
  },
};

const Grep: ToolDefinition = {
  name: 'Grep',
  description:
    'A powerful search tool built on ripgrep. Supports full regex syntax, file filtering with glob or type parameters, ' +
    'and multiple output modes (content, files_with_matches, count). Prefer this over terminal grep/rg.',
  input_schema: {
    type: 'object',
    properties: {
      pattern: {
        description:
          'The regular expression pattern to search for in file contents',
        type: 'string',
      },
      path: {
        description: 'File or directory to search in. Defaults to workspace root.',
        type: 'string',
      },
      glob: {
        description:
          'Glob pattern to filter files (e.g. "*.js", "*.{ts,tsx}")',
        type: 'string',
      },
      type: {
        description:
          'File type to search (e.g. js, py, rust, go, java). More efficient than glob for standard file types.',
        type: 'string',
      },
      output_mode: {
        description:
          'Output mode: "content" shows matching lines, "files_with_matches" shows file paths, "count" shows match counts.',
        type: 'string',
        enum: ['content', 'files_with_matches', 'count'],
      },
      head_limit: {
        description:
          'Limit output size. For "content" mode: limits total matches shown. For other modes: limits number of files.',
        type: 'integer',
        minimum: 0,
      },
      offset: {
        description:
          'Skip first N entries. Use with head_limit for pagination.',
        type: 'integer',
        minimum: 0,
      },
      '-A': {
        description: 'Number of lines to show after each match.',
        type: 'number',
      },
      '-B': {
        description: 'Number of lines to show before each match.',
        type: 'number',
      },
      '-C': {
        description: 'Number of lines to show before and after each match.',
        type: 'number',
      },
      '-i': {
        description: 'Case insensitive search. Defaults to false.',
        type: 'boolean',
      },
      '-n': {
        description: 'Show line numbers.',
        type: 'boolean',
      },
      multiline: {
        description:
          'Enable multiline mode where . matches newlines and patterns can span lines. Default: false.',
        type: 'boolean',
      },
    },
    required: ['pattern'],
  },
};

const SemanticSearch: ToolDefinition = {
  name: 'SemanticSearch',
  description:
    'Semantic search that finds code by meaning, not exact text. ' +
    'Use when exploring unfamiliar codebases, asking how/where/what questions, or finding code by meaning rather than exact text.',
  input_schema: {
    type: 'object',
    properties: {
      query: {
        description:
          'A complete question about what you want to understand. Ask as if talking to a colleague.',
        type: 'string',
      },
      target_directories: {
        description:
          'Prefix directory paths to limit search scope (single directory only, no glob patterns)',
        type: 'array',
        items: { type: 'string' },
      },
      num_results: {
        description:
          'The number of results to return. Defaults to 15. Maximum 15.',
        type: 'integer',
        minimum: 1,
        maximum: 15,
      },
    },
    required: ['query', 'target_directories'],
  },
};

const ReadLints: ToolDefinition = {
  name: 'ReadLints',
  description:
    'Read and display linter errors from the current workspace. Provide paths to specific files or directories, ' +
    'or omit to get diagnostics for all files. Only call on files you have edited or are about to edit.',
  input_schema: {
    type: 'object',
    properties: {
      paths: {
        description:
          'Optional array of paths to files or directories to read linter errors for.',
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: [],
  },
};

const EditNotebook: ToolDefinition = {
  name: 'EditNotebook',
  description:
    'Edit a jupyter notebook cell. Supports editing existing cells and creating new cells. ' +
    'Use is_new_cell=true to create, is_new_cell=false to edit. Cell indices are 0-based.',
  input_schema: {
    type: 'object',
    properties: {
      target_notebook: {
        description: 'The path to the notebook file to edit.',
        type: 'string',
      },
      cell_idx: {
        description: 'The index of the cell to edit (0-based)',
        type: 'number',
      },
      is_new_cell: {
        description:
          'If true, a new cell will be created at the specified index. If false, the existing cell will be edited.',
        type: 'boolean',
      },
      cell_language: {
        description: 'The language of the cell to edit.',
        type: 'string',
        enum: [
          'python',
          'markdown',
          'javascript',
          'typescript',
          'r',
          'sql',
          'shell',
          'raw',
          'other',
        ],
      },
      old_string: {
        description:
          'The text to replace (must be unique within the cell and match exactly).',
        type: 'string',
      },
      new_string: {
        description:
          'The edited text to replace the old_string or the content for a new cell.',
        type: 'string',
      },
    },
    required: [
      'target_notebook',
      'cell_idx',
      'is_new_cell',
      'cell_language',
      'old_string',
      'new_string',
    ],
  },
};

const TodoWrite: ToolDefinition = {
  name: 'TodoWrite',
  description:
    'Create and manage a structured task list for the current coding session. ' +
    'Helps track progress and organize complex tasks. Use for tasks with 3+ distinct steps.',
  input_schema: {
    type: 'object',
    properties: {
      todos: {
        description: 'Array of TODO items to update or create',
        type: 'array',
        minItems: 2,
        items: {
          type: 'object',
          properties: {
            id: {
              description: 'Unique identifier for the TODO item',
              type: 'string',
            },
            content: {
              description: 'The description/content of the todo item',
              type: 'string',
            },
            status: {
              description: 'The current status of the TODO item',
              type: 'string',
              enum: ['pending', 'in_progress', 'completed', 'cancelled'],
            },
          },
          required: ['id', 'content', 'status'],
        },
      },
      merge: {
        description:
          'Whether to merge with existing todos (true) or replace them (false).',
        type: 'boolean',
      },
    },
    required: ['todos', 'merge'],
  },
};

const SwitchMode: ToolDefinition = {
  name: 'SwitchMode',
  description:
    'Switch the interaction mode to better match the current task. ' +
    'Available target: "plan" for read-only collaborative planning mode. Mode switches require user consent.',
  input_schema: {
    type: 'object',
    properties: {
      target_mode_id: {
        description: 'The mode to switch to.',
        type: 'string',
        enum: ['plan'],
      },
      explanation: {
        description: 'Optional explanation for why the mode switch is requested.',
        type: 'string',
      },
    },
    required: ['target_mode_id'],
  },
};

const Task: ToolDefinition = {
  name: 'Task',
  description:
    'Launch a new agent to handle complex, multi-step tasks autonomously. ' +
    'Each subagent_type has specific capabilities. Use for broad codebase exploration or complex multi-step tasks.',
  input_schema: {
    type: 'object',
    properties: {
      prompt: {
        description: 'The task for the agent to perform',
        type: 'string',
      },
      description: {
        description: 'A short (3-5 word) description of the task',
        type: 'string',
      },
      subagent_type: {
        description: 'Subagent type to use for this task.',
        type: 'string',
        enum: ['generalPurpose', 'explore', 'shell', 'browser-use'],
      },
      model: {
        description: 'Optional model to use for this agent.',
        type: 'string',
        enum: ['fast'],
      },
      readonly: {
        description:
          'If true, the subagent will run in readonly mode with restricted write operations.',
        type: 'boolean',
      },
      resume: {
        description:
          'Optional agent ID to resume from. Sends a follow-up message to an existing agent.',
        type: 'string',
      },
      run_in_background: {
        description:
          'Run the agent in the background (returns output_file path to check later).',
        type: 'boolean',
      },
      attachments: {
        description:
          'Optional array of file paths to pass to the subagent.',
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['prompt', 'description'],
  },
};

const AskQuestion: ToolDefinition = {
  name: 'AskQuestion',
  description:
    'Collect structured multiple-choice answers from the user. ' +
    'Provide one or more questions with options. Set allow_multiple when multi-select is appropriate.',
  input_schema: {
    type: 'object',
    properties: {
      questions: {
        description: 'Array of questions to present to the user',
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          properties: {
            id: {
              description: 'Unique identifier for this question',
              type: 'string',
            },
            prompt: {
              description: 'The question text to display to the user',
              type: 'string',
            },
            options: {
              description: 'Array of answer options',
              type: 'array',
              minItems: 2,
              items: {
                type: 'object',
                properties: {
                  id: {
                    description: 'Unique identifier for this option',
                    type: 'string',
                  },
                  label: {
                    description: 'Display text for this option',
                    type: 'string',
                  },
                },
                required: ['id', 'label'],
              },
            },
            allow_multiple: {
              description:
                'If true, user can select multiple options. Defaults to false.',
              type: 'boolean',
            },
          },
          required: ['id', 'prompt', 'options'],
        },
      },
      title: {
        description: 'Optional title for the questions form',
        type: 'string',
      },
    },
    required: ['questions'],
  },
};

const WebSearch: ToolDefinition = {
  name: 'WebSearch',
  description:
    'Search the web for real-time information about any topic. Returns summarized information and relevant URLs. ' +
    'Use when you need up-to-date information that might not be in your training data.',
  input_schema: {
    type: 'object',
    properties: {
      search_term: {
        description:
          'The search term to look up on the web. Be specific and include relevant keywords.',
        type: 'string',
      },
      explanation: {
        description:
          'One sentence explanation as to why this tool is being used.',
        type: 'string',
      },
    },
    required: ['search_term'],
  },
};

const WebFetch: ToolDefinition = {
  name: 'WebFetch',
  description:
    'Fetch content from a specified URL and return its contents in readable markdown format. ' +
    'Read-only, no side effects. Authentication is not supported. Does not support binary content.',
  input_schema: {
    type: 'object',
    properties: {
      url: {
        description: 'The URL to fetch. Must be a fully-formed, valid URL.',
        type: 'string',
      },
    },
    required: ['url'],
  },
};

const GenerateImage: ToolDefinition = {
  name: 'GenerateImage',
  description:
    'Generate an image file from a text description. Only use when the user explicitly asks for an image. ' +
    'Do not use for data visualizations like charts, plots, or tables.',
  input_schema: {
    type: 'object',
    properties: {
      description: {
        description: 'A detailed description of the image.',
        type: 'string',
      },
      filename: {
        description:
          'Optional filename for the generated image (e.g. "diagram.png"). Do not include a directory path.',
        type: 'string',
      },
      reference_image_paths: {
        description:
          'Optional array of file paths to reference images as additional inputs.',
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['description'],
  },
};

const CallMcpTool: ToolDefinition = {
  name: 'CallMcpTool',
  description:
    'Call an MCP tool by server identifier and tool name with arbitrary JSON arguments. ' +
    'Always read the tool schema/descriptor before calling to ensure correct parameters.',
  input_schema: {
    type: 'object',
    properties: {
      server: {
        description: 'Identifier of the MCP server hosting the tool.',
        type: 'string',
      },
      toolName: {
        description: 'Name of the MCP tool to invoke.',
        type: 'string',
      },
      arguments: {
        description:
          'Arguments to pass to the MCP tool, as described in the tool descriptor.',
        type: 'object',
      },
    },
    required: ['server', 'toolName'],
  },
};

const FetchMcpResource: ToolDefinition = {
  name: 'FetchMcpResource',
  description:
    'Reads a specific resource from an MCP server, identified by server name and resource URI. ' +
    'Optionally set downloadPath to save the resource to disk instead of returning it.',
  input_schema: {
    type: 'object',
    properties: {
      server: {
        description: 'The MCP server identifier',
        type: 'string',
      },
      uri: {
        description: 'The resource URI to read',
        type: 'string',
      },
      downloadPath: {
        description:
          'Optional relative path in the workspace to save the resource to. When set, the resource is written to disk and not returned.',
        type: 'string',
      },
    },
    required: ['server', 'uri'],
  },
};

const CreatePlan: ToolDefinition = {
  name: 'CreatePlan',
  description:
    'Create a structured implementation plan with name, overview, detailed plan text, and associated todo items. ' +
    'Used in plan mode to propose an approach before implementation.',
  input_schema: {
    type: 'object',
    properties: {
      name: {
        description: 'Short name for the plan',
        type: 'string',
      },
      overview: {
        description: 'Brief overview of the plan',
        type: 'string',
      },
      plan: {
        description: 'Detailed plan text with implementation steps',
        type: 'string',
      },
      todos: {
        description: 'Array of todo items for the plan',
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: {
              description: 'Unique identifier for the todo',
              type: 'string',
            },
            content: {
              description: 'Description of the todo item',
              type: 'string',
            },
            status: {
              description: 'Status of the todo item',
              type: 'string',
              enum: ['pending', 'in_progress', 'completed', 'cancelled'],
            },
          },
          required: ['id', 'content', 'status'],
        },
      },
    },
    required: ['name', 'overview', 'plan', 'todos'],
  },
};

// ---------------------------------------------------------------------------
// All tools registry
// ---------------------------------------------------------------------------

const ALL_TOOLS: ToolDefinition[] = [
  Shell,
  Read,
  WriteFile,
  StrReplace,
  DeleteFile,
  Glob,
  Grep,
  SemanticSearch,
  ReadLints,
  EditNotebook,
  TodoWrite,
  SwitchMode,
  Task,
  AskQuestion,
  WebSearch,
  WebFetch,
  GenerateImage,
  CallMcpTool,
  FetchMcpResource,
  CreatePlan,
];

// ---------------------------------------------------------------------------
// Mode-based tool filtering
// ---------------------------------------------------------------------------

const READ_ONLY_TOOLS = new Set([
  'Read',
  'Grep',
  'Glob',
  'SemanticSearch',
  'ReadLints',
]);

const TOOL_SETS: Record<Mode, Set<string> | null> = {
  // null means all tools
  agent: null,
  ask: READ_ONLY_TOOLS,
  plan: new Set([
    ...READ_ONLY_TOOLS,
    'CreatePlan',
    'SwitchMode',
    'Task',
  ]),
  debug: new Set([
    ...READ_ONLY_TOOLS,
    'Shell',
  ]),
};

/**
 * Returns the tool definitions appropriate for the given mode.
 * Agent mode gets all tools; other modes get a filtered subset.
 */
export function getToolDefinitions(mode: Mode): ToolDefinition[] {
  const allowedSet = TOOL_SETS[mode];
  if (allowedSet === null) return ALL_TOOLS;
  return ALL_TOOLS.filter((t) => allowedSet.has(t.name));
}
