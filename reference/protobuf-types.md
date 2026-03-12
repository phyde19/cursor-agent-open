# Cursor Agent Protobuf Types Reference (agent.v1.*)

## Overview

The Cursor agent extension uses Protocol Buffers for client-server communication. We noticed **483 distinct `agent.v1.*` type names** visible as string literals in the extension files. These names sketch out the API contract for agent sessions.

This document organizes them by category with descriptions inferred from naming patterns and observed behavior.

## How These Were Identified

The type names are visible as string literals in the extension code, in patterns like:
- Registration: `"agent.v1.TypeName"` as protobuf type identifiers
- Error handling: type names referenced in throw/catch blocks
- Serialization: proto3 field descriptors alongside type names

## Type Categories

### 1. Core Request Lifecycle

These types manage the agent session from start to finish.

| Type Name | Purpose |
|-----------|---------|
| `AgentRunRequest` | Initiates an agent session with user message, mode, model preference |
| `AgentRunResponse` | Streaming response wrapper containing text/tool/status updates |
| `AgentStartEvent` | Emitted when agent begins processing |
| `AgentCompleteEvent` | Emitted when agent finishes |
| `AgentErrorEvent` | Error during processing |
| `AgentCancelRequest` | User cancels the agent run |
| `AgentCancelResponse` | Confirmation of cancellation |
| `AgentPauseRequest` | Pause the agent (for approval flows) |
| `AgentResumeRequest` | Resume after pause |
| `AgentStatus` | Current status enum (running, paused, complete, error) |
| `RequestedModel` | Model selection (name, provider, auto flag) |
| `AgentMode` | Enum: AGENT=1, ASK=2, DEBUG=3, PLAN=4, PROJECT=5, TRIAGE=6 |
| `AgentConfig` | Agent configuration (max turns, workspace, etc.) |
| `AgentCapabilities` | Feature flags and capability negotiation |

### 2. Conversation & Messages

| Type Name | Purpose |
|-----------|---------|
| `ConversationSummary` | Overview of a conversation (id, title, turn count) |
| `ConversationTurn` | A single turn (user message + assistant response + tool results) |
| `ConversationContext` | Attached context for a conversation |
| `UserMessage` | User's input text with attached context |
| `AssistantMessage` | Model's response (text blocks, tool uses, thinking) |
| `SystemMessage` | System-level injected messages |
| `FollowUpSuggestion` | Suggested follow-up questions |
| `PreviousConversation` | Reference to earlier conversation for context |
| `ResolvedConversation` | Fully loaded conversation with all turns |
| `ConversationMetadata` | Timestamps, model used, token counts |
| `MessageContent` | Union of text, tool_use, tool_result, thinking blocks |
| `TextBlock` | Plain text content block |
| `ThinkingBlock` | Extended thinking content |

### 3. Tool Calls (largest category)

Each tool has three associated types: Args (input), Result (output), Error (failure).

#### File Operations

| Type Name | Purpose |
|-----------|---------|
| `ReadFileToolArgs` | Read a file (path, offset, limit) |
| `ReadFileToolResult` | File content with line numbers |
| `ReadFileToolError` | File not found, permission denied, etc. |
| `EditFileToolArgs` | Edit file via find/replace (path, old_string, new_string) |
| `EditFileToolResult` | Success confirmation, lines changed |
| `EditFileToolError` | String not found, ambiguous match |
| `CreateFileToolArgs` | Create new file (path, contents) |
| `CreateFileToolResult` | Success with file path |
| `CreateFileToolError` | Already exists, permission denied |
| `DeleteFileToolArgs` | Delete file (path) |
| `DeleteFileToolResult` | Success confirmation |
| `DeleteFileToolError` | Not found, permission denied |

#### Shell

| Type Name | Purpose |
|-----------|---------|
| `RunCommandToolArgs` | Execute shell command (command, cwd, timeout) |
| `RunCommandToolResult` | stdout, stderr, exit code, duration |
| `RunCommandToolError` | Timeout, permission denied, sandbox violation |
| `CommandOutput` | Streaming command output |
| `BackgroundCommand` | Command that exceeded timeout, running in background |

#### Search

| Type Name | Purpose |
|-----------|---------|
| `SearchToolArgs` | Codebase search (query, scope) |
| `SearchToolResult` | Matching code chunks with context |
| `SearchToolError` | Index not available, query error |
| `GrepToolArgs` | Pattern-based text search (pattern, path, options) |
| `GrepToolResult` | Matching lines with file/line info |
| `GrepToolError` | Invalid regex, path error |
| `GlobToolArgs` | File pattern matching (pattern, directory) |
| `GlobToolResult` | Matching file paths |
| `GlobToolError` | Invalid pattern |
| `SemanticSearchToolArgs` | Embedding-based semantic search (query, directories) |
| `SemanticSearchToolResult` | Ranked code chunks by relevance |
| `SemanticSearchToolError` | Embeddings not available |

#### Linting

| Type Name | Purpose |
|-----------|---------|
| `LintToolArgs` | Request lint diagnostics (file paths) |
| `LintToolResult` | Diagnostic list (file, line, severity, message) |
| `LintToolError` | LSP not available |
| `DiagnosticEntry` | Single diagnostic item |
| `DiagnosticSeverity` | Enum: error, warning, info, hint |

#### Web

| Type Name | Purpose |
|-----------|---------|
| `WebFetchToolArgs` | Fetch URL content (url) |
| `WebFetchToolResult` | Markdown-converted page content |
| `WebFetchToolError` | Network error, timeout, auth required |
| `WebSearchToolArgs` | Web search (query) |
| `WebSearchToolResult` | Search results with snippets and URLs |
| `WebSearchToolError` | API error |

#### Notebook

| Type Name | Purpose |
|-----------|---------|
| `NotebookEditToolArgs` | Edit notebook cell (notebook, cell_idx, content) |
| `NotebookEditToolResult` | Success confirmation |
| `NotebookEditToolError` | Invalid cell, parse error |

#### Image

| Type Name | Purpose |
|-----------|---------|
| `ImageGenerationToolArgs` | Generate image from description |
| `ImageGenerationToolResult` | Generated image path |
| `ImageGenerationToolError` | Generation failed |

#### MCP

| Type Name | Purpose |
|-----------|---------|
| `McpToolArgs` | Call MCP tool (server, tool name, arguments) |
| `McpToolResult` | Tool response content |
| `McpToolError` | Server not found, tool error |
| `McpResourceArgs` | Fetch MCP resource (server, uri) |
| `McpResourceResult` | Resource content |
| `McpResourceError` | Resource not found |

#### Planning

| Type Name | Purpose |
|-----------|---------|
| `PlanToolArgs` | Create implementation plan (name, overview, steps) |
| `PlanToolResult` | Plan file path |
| `PlanToolError` | Write error |

#### Task/Subagent

| Type Name | Purpose |
|-----------|---------|
| `SubAgentToolArgs` | Spawn subagent (prompt, type, model) |
| `SubAgentToolResult` | Subagent response |
| `SubAgentToolError` | Spawn/execution error |
| `SubAgentType` | Enum: generalPurpose, explore, shell, browser-use |
| `SubAgentStatus` | Running, complete, error |

### 4. Context Injection

| Type Name | Purpose |
|-----------|---------|
| `FileContext` | Single file with path, content, language |
| `FolderContext` | Directory listing |
| `CodebaseContext` | Project-level context (language, framework) |
| `TerminalContext` | Terminal state (pid, cwd, output) |
| `GitContext` | Git state (branch, status, diff) |
| `LintContext` | Current linter diagnostics |
| `UserInfoContext` | OS, shell, workspace info |
| `WorkspaceContext` | Workspace settings and structure |
| `AttachedContext` | User-attached context (@ mentions) |
| `RecentFiles` | Recently viewed/edited files |
| `OpenTabs` | Currently open editor tabs |
| `CursorPosition` | Current cursor location in editor |
| `SelectionRange` | Selected text range |
| `EditHistory` | Recent edit operations |

### 5. Streaming Protocol

| Type Name | Purpose |
|-----------|---------|
| `TextDelta` | Incremental text token |
| `ThinkingDelta` | Incremental thinking token |
| `ToolCallStart` | Tool invocation beginning (name, id) |
| `ToolCallDelta` | Incremental tool input JSON |
| `ToolCallComplete` | Tool execution finished |
| `ToolResultUpdate` | Tool result being sent back |
| `ReasoningUpdate` | Model reasoning state change |
| `TokenUsage` | Input/output token counts |
| `CostEstimate` | Estimated cost for the turn |
| `StreamMetadata` | Stream connection info |

### 6. Permissions and Safety

| Type Name | Purpose |
|-----------|---------|
| `ToolApprovalRequest` | Request user approval for a tool call |
| `ToolApprovalResponse` | User's approval decision (approve/deny/always) |
| `ApprovalPolicy` | Per-tool approval settings |
| `SandboxConfig` | Sandbox restrictions for tool execution |
| `SecurityContext` | Security metadata for the session |
| `AllowedPaths` | Permitted filesystem paths |
| `BlockedCommands` | Commands that are blocked |

### 7. Session Management

| Type Name | Purpose |
|-----------|---------|
| `SessionInit` | Initialize agent session |
| `SessionConfig` | Session-level configuration |
| `SessionState` | Current session state |
| `SessionResume` | Resume a previous session |
| `WorkspaceInit` | Workspace initialization data |
| `ExtensionCapabilities` | What extensions are available |

### 8. Git Operations

| Type Name | Purpose |
|-----------|---------|
| `GitStatusResult` | git status output |
| `GitDiffResult` | git diff output |
| `GitLogResult` | git log output |
| `CommitRequest` | Create a commit |
| `PullRequestRequest` | Create a pull request |
| `BranchInfo` | Branch metadata |

### 9. UI/Editor Integration

| Type Name | Purpose |
|-----------|---------|
| `EditorAction` | Action to perform in editor |
| `FileDecoration` | Visual decorations on files |
| `InlineCompletion` | Inline code completion |
| `CodeAction` | Quick fix / refactoring action |
| `ProgressUpdate` | Progress indicator update |
| `NotificationRequest` | Show notification to user |
| `StatusBarUpdate` | Update status bar text |

### 10. Telemetry and Metrics

| Type Name | Purpose |
|-----------|---------|
| `TelemetryEvent` | Usage telemetry data |
| `PerformanceMetric` | Timing and performance data |
| `ErrorReport` | Error telemetry |
| `FeatureUsage` | Feature usage tracking |
| `ModelLatency` | Model response timing |

## Notes

1. **Not all 483 types are documented here** — some are internal implementation details (e.g., protobuf wrapper types, deprecated types, internal service types).

2. **Field names are inferred** — the minified code preserves type names but not always field names. Field names in the TypeScript reconstruction (`src/protocol/types.ts`) are our best inference based on naming patterns, protobuf conventions, and observed behavior.

3. **Enum values** — Some enums have known values (AgentMode: AGENT=1, ASK=2, etc.), others are inferred.

4. **Versioning** — All types are in the `agent.v1` namespace, suggesting this is the first (or current) major version of the protocol. Breaking changes would likely use `agent.v2`.
