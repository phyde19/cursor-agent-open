# Cursor Agent System Architecture

## Overview

The Cursor agent system is a distributed architecture spanning three environments:

- **The IDE client** — An Electron-based VS Code fork running on the user's machine
- **Cursor's cloud backend** — API gateways at `api2.cursor.sh` and `api3.cursor.sh`
- **The workspace server** — A remote or local machine running the cursor-server and agent extensions

The agent's job is conceptually simple: accept a user message, build a prompt with context, call a model, execute any tool calls, and loop until the model stops. The complexity lives in the protocol that connects these three layers, the context injection that makes the model aware of the IDE state, and the tool execution framework that lets the model act on the world.

---

## The IDE Client

The IDE client is a modified VS Code Electron app. It manages the chat UI, user authentication, model selection, and tool approval.

### Key Services

These are registered in VS Code's dependency injection system and instantiated in `server-main.js` (~1.2 MB minified):

| Service | Responsibility |
|---|---|
| `composerChatService` | Chat UI, message threading, conversation history |
| `composerAgentService` | Agent session lifecycle, mode selection, tool approval flow |
| `aiServiceImpl` | Model API routing through Cursor's backend |
| `toolFormer` | Tool definition, schema generation, execution dispatch |

### Model Selection

Users select models through the UI: "Auto", or a specific model (Claude Sonnet 4, GPT-4o, Gemini 2.5 Pro, etc.). When "Auto" is selected, the resolution happens **server-side** — the client sends a `RequestedModel` identifier and Cursor's backend picks the actual model. The client code is model-agnostic:

```typescript
interface RequestedModel {
  model_name: string;
  provider?: string;
  parameters?: RequestedModelParameterValue[];
}
```

---

## Cursor's Cloud Backend

### Endpoints

| Endpoint | Purpose |
|---|---|
| `api2.cursor.sh` | Primary API gateway — model routing, updates, billing, authentication |
| `api3.cursor.sh/tev1/v1` | Telemetry |
| `marketplace.cursorapi.com` | Extension marketplace |

### Model Routing

The backend acts as a multi-model proxy to Anthropic, OpenAI, Google (Gemini), Deepseek, and others. It handles:

- API key management (users don't need their own keys on the default plan)
- Rate limiting and billing enforcement
- Subscription-tier feature gating
- "Auto" mode resolution — selecting a model based on task complexity (heuristics unknown)

The local agent sends `RequestedModel` identifiers; the backend makes the actual model API call and streams results back.

---

## The Workspace Server

The workspace server runs on the user's machine (or a remote host connected via SSH). It hosts the VS Code server process and a set of extensions that implement the agent.

### Extension Structure

Located at `~/.cursor-server/cli/servers/Stable-<hash>/server/extensions/`:

| Extension | Size | Purpose |
|---|---|---|
| **cursor-agent** | ~3 MB | Core agent orchestration, protobuf protocol, tool dispatch |
| **cursor-agent-exec** | — | Tool execution with permission management |
| **cursor-mcp** | — | MCP (Model Context Protocol) server management |
| **cursor-retrieval** | — | Codebase indexing, embeddings, semantic search |
| **cursor-browser-automation** | — | Browser automation via Playwright |
| **cursor-shadow-workspace** | — | Shadow workspace for safe code linting/validation |
| **cursor-always-local** | — | Services that must run on the local machine |
| **cursor-commits** | — | Git commit assistance and smart commit messages |
| **cursor-ndjson-ingest** | — | NDJSON data ingestion for structured logs |

### claude-agent-sdk Integration

Cursor bundles `@anthropic-ai/claude-agent-sdk` v0.2.4 (a public npm package). It is used **only for local tool execution**, not for model API calls. It provides:

- A bundled `ripgrep` binary for fast code search
- Tree-sitter parsers for code structure analysis
- File I/O sandboxing
- Bash execution with timeout and background process management

Located at `extensions/cursor-agent/dist/claude-agent-sdk/cli.js` (~10 MB minified).

---

## The Protobuf Protocol (`agent.v1.*`)

The client and workspace server communicate using Protocol Buffers. The full schema contains ~483 distinct message types, reconstructed in this project as TypeScript interfaces in `src/protocol/types.ts` (2396 lines).

### Core Request Lifecycle

```
AgentRunRequest
  ├── mode: AgentMode
  ├── conversation_state: ConversationState
  ├── invocation_context: InvocationContext
  ├── requested_model: RequestedModel
  ├── thinking_style: ThinkingStyle
  ├── sandbox_policy: SandboxPolicy
  ├── user_message: UserMessage
  ├── cursor_rules: CursorRule[]
  ├── agent_skills: AgentSkill[]
  ├── selected_context: SelectedContext[]
  ├── mcp_tools: McpTools
  ├── hooks_config: HooksConfigInfo
  └── repository_indexing_info: RepositoryIndexingInfo
```

The `AgentMode` enum defines the available modes:

```typescript
enum AgentMode {
  UNSPECIFIED = 0,
  AGENT = 1,      // Full implementation access
  ASK = 2,        // Read-only Q&A
  DEBUG = 3,      // Systematic investigation
  PLAN = 4,       // Read-only collaborative design
  PROJECT = 5,    // (Not yet publicly documented)
  TRIAGE = 6,     // (Not yet publicly documented)
}
```

### Conversation State

Conversations are modeled as a sequence of turns, each containing steps (tool calls, text, thinking):

```
ConversationState
  ├── turns: ConversationTurn[]
  │     ├── role: "user" | "assistant" | "system"
  │     ├── content: string
  │     ├── steps: ConversationStep[]
  │     │     ├── tool_call: ToolCall
  │     │     ├── assistant_message: AssistantMessage
  │     │     └── thinking_message: ThinkingMessage
  │     ├── agent_turn: AgentConversationTurn
  │     └── shell_turn: ShellConversationTurn
  ├── summary: ConversationSummary
  ├── plan: ConversationPlan
  └── token_details: ConversationTokenDetails
        ├── input_tokens
        ├── output_tokens
        ├── cache_read_tokens
        ├── cache_write_tokens
        └── thinking_tokens
```

Long conversations are managed through `ConversationSummary` — the system can compact older turns into a summary and archive to stay within context limits.

### Streaming Protocol

Responses stream back as a series of typed updates:

| Update Type | Purpose |
|---|---|
| `TextDeltaUpdate` | Incremental text from the model |
| `ThinkingDeltaUpdate` | Incremental thinking/reasoning text |
| `ThinkingCompletedUpdate` | Full thinking block when complete |
| `ToolCallStartedUpdate` | Tool call initiated (name + ID) |
| `ToolCallDeltaUpdate` | Incremental tool call arguments |
| `ToolCallCompletedUpdate` | Tool call result or error |
| `StepStartedUpdate` | New step in the agent loop |
| `StepCompletedUpdate` | Step finished (with timing) |
| `TokenDeltaUpdate` | Token usage counters |
| `HeartbeatUpdate` | Keep-alive during long operations |
| `ShellOutputDeltaUpdate` | Streaming shell stdout/stderr |
| `SummaryUpdate` | Conversation compaction events |
| `TurnEndedUpdate` | Agent turn completed (with reason) |
| `InteractionUpdate` | Async user interaction (ask question, mode switch) |
| `PromptSuggestionUpdate` | Follow-up prompt suggestions |

### Tool Call Types

Every tool in the system follows a consistent pattern: `{Tool}Args`, `{Tool}ToolCall`, `{Tool}Result` (a discriminated union of success/error/rejected variants).

**File Operations:**

| Type Prefix | Tool |
|---|---|
| `ReadTool*` | Read files with optional line ranges |
| `Edit*` | String replacement edits (`StrReplace`) |
| `Delete*` | File deletion |
| `GlobTool*` | Glob pattern file search |
| `Grep*` | Regex search (ripgrep-based) |
| `SemSearchTool*` | Semantic/embedding-based search |
| `Ls*` | Directory listing with tree structure |

**Shell:**

| Type Prefix | Tool |
|---|---|
| `Shell*` | Command execution with success/failure/timeout/rejected/spawn_error variants |
| `ShellStream*` | Streaming stdout/stderr/exit/backgrounded events |
| `BackgroundShellSpawn*` | Background process management |
| `WriteShellStdin*` | Writing to running process stdin |

**Web:**

| Type Prefix | Tool |
|---|---|
| `WebFetch*` | URL content retrieval |
| `WebSearch*` | Web search with references |

**User Interaction:**

| Type Prefix | Tool |
|---|---|
| `AskQuestion*` | Structured multiple-choice questions |
| `SwitchMode*` | Mode switching with approval flow |
| `Task*` / `Subagent*` | Subagent spawning and management |
| `UpdateTodos*` / `ReadTodos*` | Task list management |

**Code Intelligence:**

| Type Prefix | Tool |
|---|---|
| `Diagnostics*` / `ReadLintsTool*` | Linter error retrieval |
| `CreatePlan*` | Structured implementation plans |
| `GenerateImage*` | Image generation from descriptions |
| `ApplyAgentDiff*` | Diff-based file modifications |

**MCP (Model Context Protocol):**

| Type Prefix | Tool |
|---|---|
| `Mcp*` | MCP tool execution |
| `McpAuth*` | MCP server authentication |
| `ListMcpResources*` | Resource discovery |
| `ReadMcpResource*` | Resource retrieval |

### Context Selections

The `SelectedContext` type is a union of 20+ context types that users can attach via `@` mentions:

```typescript
interface SelectedContext {
  file?: SelectedFile;               // @file.ts
  folder?: SelectedFolder;           // @src/components/
  code_selection?: SelectedCodeSelection; // Selected code in editor
  terminal?: SelectedTerminal;       // @terminal
  image?: SelectedImage;             // Pasted/attached images
  video?: SelectedVideo;             // Attached videos
  git_diff?: SelectedGitDiff;        // @git diff
  git_commit?: SelectedGitCommit;    // @commit
  pull_request?: SelectedPullRequest; // @PR
  past_chat?: SelectedPastChat;      // @previous chat
  external_link?: SelectedExternalLink; // @URL
  documentation?: SelectedDocumentation; // @docs
  browser?: SelectedBrowser;         // Browser state
  cursor_rule?: SelectedCursorRule;  // .cursor/rules files
  console_log?: SelectedConsoleLog;  // Console output
  subagent?: SelectedSubagent;       // Previous subagent output
  // ... and more
}
```

### Permissions and Safety

The protocol includes several safety mechanisms:

**Sandbox Policy:**
```typescript
enum SandboxPolicyType {
  NONE = 1,        // No sandboxing
  PERMISSIVE = 2,  // Allow most operations
  RESTRICTIVE = 3, // Strict sandboxing
}

interface SandboxPolicy {
  type: SandboxPolicyType;
  network_policy?: NetworkPolicy;  // Host allow/deny lists
}
```

**Tool Hooks:**
```typescript
interface HooksConfigInfo {
  has_pre_tool_use?: boolean;     // Intercept before execution
  has_post_tool_use?: boolean;    // Inspect after execution
  has_post_tool_use_failure?: boolean; // Handle failures
  has_pre_compact?: boolean;      // Before conversation compaction
}
```

Pre-tool-use hooks can approve, reject, or modify tool arguments before execution. Post-tool-use hooks receive the result for logging or side effects.

---

## The System Prompt

The system prompt is the behavioral contract between the IDE and the AI model. It is a ~10K token document assembled dynamically from templates.

### Structure

The prompt is built by `buildSystemPrompt()` in `src/prompt/system-prompt.ts`. It concatenates these sections:

| Section | XML Tag | Content |
|---|---|---|
| Core Identity | *(none)* | "You are an AI coding assistant, powered by [model]" |
| System Communication | `<system-communication>` | How `<system_reminder>` tags work, `@` mention syntax |
| Tone & Style | `<tone_and_style>` | No emojis, use tools not text, prefer editing over creating |
| Tool Calling | `<tool_calling>` | Prefer specialized tools over shell, standard format only |
| Making Code Changes | `<making_code_changes>` | Read before edit, no binary generation, fix linter errors |
| No Thinking in Code | `<no_thinking_in_code_or_commands>` | Don't use comments as scratchpad |
| Linter Errors | `<linter_errors>` | Post-edit linting workflow |
| Citing Code | `<citing_code>` | `startLine:endLine:filepath` format for existing code, markdown for new code |
| Line Numbers | `<inline_line_numbers>` | `LINE_NUMBER\|LINE_CONTENT` metadata format |
| Terminal Files | `<terminal_files_information>` | Terminal state file format (`pid`, `cwd`, `last_command`, `exit_code`) |
| Task Management | `<task_management>` | When to use the todo system |
| Git Safety | `<committing-changes-with-git>` | Never force push, never amend pushed commits, HEREDOC format |
| PR Creation | `<creating-pull-requests>` | `gh pr create` workflow with HEREDOC body |
| Long-Running Commands | `<managing-long-running-commands>` | `block_until_ms`, backgrounding, polling strategy |
| Mode Selection | `<mode_selection>` | Mode-specific instructions (varies by current mode) |

### Dynamic Context Injection

Before each user message, the system injects context blocks:

```
<user_info>
  OS Version, Shell, Workspace Path, Git status, Date, Terminals folder
</user_info>

<agent_transcripts>
  Path to past chat history
</agent_transcripts>

<agent_skills>
  Available skills with SKILL.md paths
</agent_skills>

<open_and_recently_viewed_files>
  Files the user has open/recently viewed, with focus and cursor position
</open_and_recently_viewed_files>

<mcp_file_system>
  Available MCP servers, tool descriptors, resource discovery instructions
</mcp_file_system>
```

The context templates are defined in `src/prompt/context-templates.ts` with builder functions:

| Function | Output |
|---|---|
| `buildUserInfoBlock()` | OS, shell, workspace, git, date |
| `buildOpenFilesBlock()` | Recently viewed files with focus state |
| `buildTerminalStateBlock()` | Terminal PIDs, CWDs, last commands |
| `buildLinterErrorsBlock()` | Current diagnostics by file |

### Mode-Specific Prompt Addenda

Each mode appends its own instruction block. For example, Plan mode adds:

> "You are in PLAN MODE — a read-only, collaborative planning mode. Your job is to help the user think through implementation approaches before writing code. Do NOT make any edits to files."

---

## Agent Modes

| Mode | Display Name | Read-Only | Allowed Tool Sets | Can Switch To |
|---|---|---|---|---|
| `agent` | Agent Mode | No | `all` (20 tools) | `plan` |
| `plan` | Plan Mode | Yes | `read`, `search`, `plan`, `meta` | *(none)* |
| `ask` | Ask Mode | Yes | `read`, `search` | *(none)* |
| `debug` | Debug Mode | Yes | `read`, `search`, `shell_readonly` | *(none)* |

### Tool Set Breakdown

```
READ_TOOLS   = [Read, Glob, Grep, SemanticSearch, ReadLints]
SEARCH_TOOLS = [Glob, Grep, SemanticSearch]
PLAN_TOOLS   = [CreatePlan, SwitchMode, Task, TodoWrite]
META_TOOLS   = [SwitchMode, Task, CallMcpTool, FetchMcpResource]
```

Mode filtering is implemented in `isToolAllowedInMode()` — Agent mode bypasses all checks (`allowedToolSets: ['all']`), while other modes check tool membership in their declared sets.

---

## Tool Definitions

Tool definitions are JSON schemas sent to the model in the `tools` parameter of API requests. They are defined in `src/prompt/tool-definitions.ts` and filtered by mode via `getToolDefinitions()`.

### Complete Tool Inventory (20 tools)

**File System (6):**

| Tool | Description |
|---|---|
| `Read` | Read files with optional `offset`/`limit` for pagination. Supports images and PDFs. |
| `Write` | Create or overwrite files. |
| `StrReplace` | Exact string replacement with optional `replace_all`. Fails if `old_string` is not unique. |
| `Delete` | Delete files with graceful failure. |
| `Glob` | File search by glob pattern, sorted by modification time. |
| `Grep` | Regex search via ripgrep with `content`/`files_with_matches`/`count` modes and context lines. |

**Code Intelligence (3):**

| Tool | Description |
|---|---|
| `SemanticSearch` | Embedding-based code search. Takes a natural language `query` and `target_directories`. |
| `ReadLints` | Retrieve linter diagnostics for specific files or the whole workspace. |
| `EditNotebook` | Edit Jupyter notebook cells. Supports creating new cells and editing existing ones. |

**Execution (1):**

| Tool | Description |
|---|---|
| `Shell` | Execute shell commands with `block_until_ms` timeout (default 30s). Commands exceeding the timeout are backgrounded with output streamed to a terminal file. |

**Web (2):**

| Tool | Description |
|---|---|
| `WebSearch` | Search the web. Returns summarized results with URLs. |
| `WebFetch` | Fetch URL content, converted to readable markdown. Read-only, no auth support. |

**User Interaction (2):**

| Tool | Description |
|---|---|
| `AskQuestion` | Present structured multiple-choice questions to the user. |
| `GenerateImage` | Generate images from text descriptions. Only when explicitly requested. |

**Planning & Task Management (3):**

| Tool | Description |
|---|---|
| `TodoWrite` | Create/update a structured task list. Uses `merge` flag for incremental updates. |
| `CreatePlan` | Propose a structured implementation plan (plan mode only). |
| `Task` | Launch subagents: `generalPurpose`, `explore`, `shell`, `browser-use`. |

**Meta (3):**

| Tool | Description |
|---|---|
| `SwitchMode` | Request mode change (requires user approval). Only `plan` is a valid target from `agent`. |
| `CallMcpTool` | Call an MCP tool by server name and tool name with JSON arguments. |
| `FetchMcpResource` | Read a resource from an MCP server by URI. |

---

## The Agent Loop

### High-Level Flow

```
User Message
     │
     ▼
┌─────────────────────────────────────────────┐
│  Build System Prompt                        │
│  (system-prompt.ts + context-templates.ts)  │
│  + Inject dynamic context blocks            │
│  + Filter tools by current mode             │
└─────────────────┬───────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────┐
│  Model API Call                             │
│  (Anthropic Messages API / OpenAI Chat API) │
│  system + messages + tools → streaming      │
└─────────────────┬───────────────────────────┘
                  │
                  ▼
         ┌────────────────┐
         │ Parse Response  │
         └───┬────┬────┬──┘
             │    │    │
     ┌───────┘    │    └───────┐
     ▼            ▼            ▼
   Text       Thinking     Tool Use
   (display)  (verbose)    (execute)
                               │
                               ▼
                      ┌──────────────────┐
                      │ Execute Tool     │
                      │ (tool registry)  │
                      └────────┬─────────┘
                               │
                               ▼
                      ┌──────────────────┐
                      │ Tool Result      │
                      │ → user message   │
                      └────────┬─────────┘
                               │
                               ▼
                      ┌──────────────────┐
                      │ Next model turn  │
                      │ (loop back)      │
                      └──────────────────┘
```

### Implementation

The loop is implemented in `Orchestrator.run()` (`src/agent/orchestrator.ts`):

1. Add the user message to the conversation
2. For each turn (up to `maxTurns`, default 50):
   a. Get tool definitions filtered for the current mode
   b. Send system prompt + conversation history + tools to the model
   c. Add the assistant response to the conversation
   d. Extract text blocks (accumulated as final output)
   e. Extract tool use blocks
   f. If no tool uses or `stopReason === 'end_turn'` → **break**
   g. Execute each tool call sequentially
   h. Add tool results to the conversation as a user message
   i. Loop

### Termination Conditions

The loop terminates when:

- **Model returns `end_turn`** — text-only response, no more tools needed
- **No tool uses in response** — model is done
- **`maxTurns` reached** — safety limit (default 50)
- **Fatal error** — unrecoverable error in tool execution or API call
- **User interruption** — (in the IDE, not in standalone CLI)

### Tool Execution

Tool execution follows this pipeline:

```
Tool Use from model
     │
     ▼
Mode check (isToolAllowedInMode)
     │ ← Error if tool not allowed
     ▼
Meta tool check (SwitchMode, Task, MCP)
     │ ← Handled specially by orchestrator
     ▼
Registry lookup (getToolHandler)
     │ ← Error if unknown tool
     ▼
Handler execution (with workspace path)
     │
     ▼
Tool Result (content string or error)
```

Meta tools (`SwitchMode`, `Task`, `CallMcpTool`, `FetchMcpResource`) are handled directly by the orchestrator rather than dispatched to the tool registry. In standalone mode, `Task` creates a placeholder response; in the IDE, it spawns a nested agent process.

---

## Model Providers

The system supports two provider backends, both implementing the `ModelProvider` interface:

```typescript
interface ModelProvider {
  sendMessage(params: {
    systemPrompt: string;
    messages: Message[];
    tools: ToolDefinition[];
    onStream?: (event: StreamEvent) => void;
  }): Promise<ModelResponse>;
}
```

### Anthropic Provider (`src/model/anthropic.ts`)

- Uses the `@anthropic-ai/sdk` streaming Messages API
- Converts internal `Message[]` to Anthropic's `MessageParam[]` format
- Handles thinking blocks (`ThinkingContent`) — enabled when model name contains "thinking"
- Streams events: `message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta`
- Deduplicates content blocks between streaming and `finalMessage()` to avoid double-counting
- Maps stop reasons: `end_turn`, `tool_use`, `max_tokens`, `stop_sequence`

### OpenAI Provider (`src/model/openai-compat.ts`)

- Uses the `openai` SDK with streaming chat completions
- System prompt goes as a `system` message (first in the array)
- Tool calls use OpenAI's `function` calling format
- Tool results are sent as `tool` role messages with `tool_call_id`
- Thinking content is silently dropped (OpenAI doesn't support it natively)
- Maps finish reasons: `stop` → `end_turn`, `tool_calls` → `tool_use`, `length` → `max_tokens`

### Message Format

Internal messages use a provider-agnostic format:

```typescript
interface Message {
  role: 'user' | 'assistant' | 'system';
  content: MessageContent[];
}

type MessageContent =
  | TextContent        // { type: 'text', text: string }
  | ToolUseContent     // { type: 'tool_use', id, name, input }
  | ToolResultContent  // { type: 'tool_result', tool_use_id, content, is_error? }
  | ThinkingContent;   // { type: 'thinking', thinking: string }
```

Tool results are packed into user messages (matching the Anthropic convention where tool results are user-role content blocks).

---

## Conversation Management

The `Conversation` class (`src/agent/conversation.ts`) maintains the full message history:

- `addUserMessage(content)` — wraps text in a `TextContent` block
- `addAssistantMessage(content)` — stores raw `MessageContent[]` from the model
- `addToolResults(results)` — packs `ToolResultContent[]` into a user message
- `getMessages()` — returns a shallow copy of the history
- `toJSON()` / `fromJSON()` — serialization for persistence

The turn counter tracks assistant responses (not total messages), used for `maxTurns` enforcement.

---

## Subagent System

The `Task` tool launches specialized subagents. In the IDE, these run as nested orchestrator instances with their own conversation context. The protocol defines these subagent types:

```typescript
enum SubagentType {
  BASH = 1,           // Shell-focused tasks
  BROWSER_USE = 2,    // Playwright browser automation
  COMPUTER_USE = 3,   // Full computer control
  CUSTOM = 4,         // User-defined subagent
  DEBUG = 5,          // Debugging specialist
  EXPLORE = 6,        // Fast codebase exploration
  MEDIA_REVIEW = 7,   // Video/media review
  SHELL = 8,          // Shell command specialist
  VM_SETUP_HELPER = 9, // VM environment setup
}
```

The user-facing tool exposes a simplified set: `generalPurpose`, `explore`, `shell`, `browser-use`. Each subagent can be:

- Run in foreground (blocks parent until complete)
- Run in background (`run_in_background: true`, returns an output file path)
- Resumed (`resume: agentId`, sends follow-up to existing agent)
- Run read-only (`readonly: true`, restricted write operations)
- Given a specific model (`model: 'fast'` for cheaper/faster execution)

Subagent state is persisted via `SubagentPersistedState`:

```typescript
interface SubagentPersistedState {
  agent_id: string;
  subagent_type: SubagentType;
  conversation_state?: ConversationState;
  is_running: boolean;
}
```

---

## Cursor Rules and Skills

### Cursor Rules

Rules are prompt fragments injected into the system prompt. They come in four types:

```typescript
enum CursorRuleType {
  GLOBAL = 1,           // Applied to all conversations
  FILE_GLOBS = 2,       // Applied when matching files are involved
  AGENT_FETCHED = 3,    // Fetched from a URL at runtime
  MANUALLY_ATTACHED = 4, // Explicitly attached by user (@rule)
}
```

Rules live in `.cursor/rules/` and are loaded from `CursorRule` objects with `name`, `content`, `type`, and optional `source` (path or URL).

### Agent Skills

Skills are reusable instruction sets stored as `SKILL.md` files:

```typescript
interface AgentSkill {
  name: string;
  descriptor: SkillDescriptor;  // path + description
  options?: SkillOptions;       // auto_invoke flag
}
```

The system prompt instructs the model to read and follow skill files when relevant — the skill file content is not inlined into the prompt, only the path and description are listed.

---

## Security and Sandboxing

### File Operations

- All file tools receive the `workspacePath` and operations are scoped to it
- Edit operations (`StrReplace`) fail if the `old_string` is not unique — preventing ambiguous edits
- Delete operations fail gracefully for non-existent files, busy files, and permission errors

### Shell Execution

- Commands run with the user's permissions (no elevation)
- Commands have a configurable timeout (`block_until_ms`, default 30s)
- Long-running commands are backgrounded — output streams to a terminal file
- The system prompt includes explicit rules: never `push --force` to main, never amend pushed commits

### Network Policy

```typescript
interface NetworkPolicy {
  default_action: NetworkPolicyDefaultAction; // ALLOW or DENY
  allowed_hosts?: string[];
  denied_hosts?: string[];
  logging?: NetworkPolicyLoggingConfig;
}
```

### Tool Approval

In the IDE, tool execution goes through an approval flow:
1. Agent proposes a tool call
2. IDE presents approval UI (for destructive/sensitive operations)
3. User approves or rejects
4. Result feeds back into the conversation

The approval flow is mediated through `InteractionQuery`/`InteractionResponse` messages in the streaming protocol.

### Tool Hooks

Hooks provide extension points for custom validation:

```
Pre-tool-use hook → Can approve, reject, or modify tool arguments
Post-tool-use hook → Receives result for logging/side effects
Post-tool-use-failure hook → Handles tool execution errors
Pre-compact hook → Controls conversation compaction
```

---

## Key Files in This Project

| File | Lines | Purpose |
|---|---|---|
| `src/protocol/types.ts` | 2396 | Reconstructed protobuf types (483 message types) |
| `src/prompt/system-prompt.ts` | 580 | System prompt builder with all instruction sections |
| `src/prompt/tool-definitions.ts` | 764 | Tool JSON schemas sent to the model |
| `src/prompt/context-templates.ts` | 139 | Dynamic context injection templates |
| `src/agent/orchestrator.ts` | 219 | Core agent loop and tool dispatch |
| `src/agent/modes.ts` | 79 | Mode definitions and tool filtering |
| `src/agent/conversation.ts` | 63 | Message history management |
| `src/model/anthropic.ts` | 249 | Anthropic Messages API streaming adapter |
| `src/model/openai-compat.ts` | 227 | OpenAI Chat Completions streaming adapter |
| `src/model/provider.ts` | 27 | Provider interface and factory |
| `src/model/types.ts` | 54 | Internal message/response types |
| `src/tools/registry.ts` | 48 | Tool handler registry (16 handlers + 4 meta tools) |
| `src/cli.ts` | 151 | CLI entry point with interactive mode |
| `src/index.ts` | 10 | Public API exports |

---

## Key Files in the Real Cursor System

| File | Size | Purpose |
|---|---|---|
| `server-main.js` | ~1.2 MB | VS Code remote server bundle with DI services |
| `cursor-agent/dist/main.js` | ~3 MB | Agent orchestration, protobuf protocol, tool dispatch |
| `cursor-agent/dist/claude-agent-sdk/cli.js` | ~10 MB | Tool execution engine (ripgrep, tree-sitter, sandboxing) |
| `product.json` | ~1458 lines | Server configuration, API endpoints, feature flags |

---

## End-to-End Request Flow

Here is the complete path of a single user message through the system:

```
1. User types message in Cursor IDE chat panel
     │
2. composerChatService packages message with:
   ├── SelectedContext[] (@ mentions, code selections)
   ├── InvocationContext (open files, workspace, OS, terminals)
   ├── CursorRule[] (active rules from .cursor/rules/)
   └── AgentSkill[] (available skills)
     │
3. composerAgentService creates AgentRunRequest protobuf
   with mode, model, sandbox policy, hooks config
     │
4. Request sent to workspace server (cursor-agent extension)
     │
5. cursor-agent builds system prompt:
   ├── Static instruction sections (~10K tokens)
   ├── Dynamic context (user_info, open_files, terminals, lints)
   ├── Mode-specific addendum
   └── Skills/MCP/Rules sections
     │
6. cursor-agent sends to Cursor cloud (api2.cursor.sh):
   ├── system prompt
   ├── conversation history
   ├── tool definitions (filtered by mode)
   └── model selection (or "Auto")
     │
7. Cursor cloud routes to model provider (Anthropic/OpenAI/Google)
     │
8. Model streams response back through all layers:
   ├── TextDelta → displayed in chat
   ├── ThinkingDelta → displayed in verbose/debug
   └── ToolUse → dispatched to tool handlers
     │
9. Tool execution on workspace server:
   ├── Pre-tool-use hook (if configured)
   ├── Permission check (mode filtering)
   ├── Tool handler execution
   ├── Post-tool-use hook (if configured)
   └── Result packaged as ToolResultContent
     │
10. Tool result fed back as user message → goto step 6
      │
11. Loop terminates when model returns end_turn
      │
12. Final text displayed to user
    Applied file changes shown in diff view
    Terminal output shown in embedded terminal
```
