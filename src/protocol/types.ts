/**
 * TypeScript interfaces inspired by the agent.v1 protobuf types used in Cursor.
 *
 * We noticed ~483 agent.v1.* type names visible as string literals in the
 * extension code and used them as a starting point to sketch out interfaces
 * for the protocol. Field names are our best guess based on naming patterns,
 * protobuf conventions, and observed behavior.
 *
 * This file covers the core types for the agent loop: request lifecycle,
 * conversation state, streaming updates, tool calls, and context selections.
 */

// ============================================================================
// PRIMITIVES
// ============================================================================

export interface Position {
  line: number;
  character: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export interface StackTrace {
  frames: CallFrame[];
}

export interface CallFrame {
  function_name: string;
  file_path?: string;
  line?: number;
  column?: number;
}

// ============================================================================
// ENUMS
// ============================================================================

export enum AgentMode {
  UNSPECIFIED = 0,
  AGENT = 1,
  ASK = 2,
  DEBUG = 3,
  PLAN = 4,
  PROJECT = 5,
  TRIAGE = 6,
}

export enum Phase {
  UNSPECIFIED = 0,
  THINKING = 1,
  TOOL_CALLING = 2,
  RESPONDING = 3,
  SUMMARIZING = 4,
  COMPLETED = 5,
  ERROR = 6,
}

export enum ThinkingStyle {
  UNSPECIFIED = 0,
  NONE = 1,
  BRIEF = 2,
  VERBOSE = 3,
}

export enum DiagnosticSeverity {
  UNSPECIFIED = 0,
  ERROR = 1,
  WARNING = 2,
  INFO = 3,
  HINT = 4,
}

export enum TodoStatus {
  UNSPECIFIED = 0,
  PENDING = 1,
  IN_PROGRESS = 2,
  COMPLETED = 3,
  CANCELLED = 4,
}

export enum MouseButton {
  LEFT = 0,
  RIGHT = 1,
  MIDDLE = 2,
}

export enum ScrollDirection {
  UP = 0,
  DOWN = 1,
  LEFT = 2,
  RIGHT = 3,
}

export enum RecordingMode {
  UNSPECIFIED = 0,
  START = 1,
  SAVE = 2,
  DISCARD = 3,
}

export enum PackageType {
  UNSPECIFIED = 0,
  SKILL = 1,
  RULE = 2,
}

// ============================================================================
// CORE REQUEST TYPES
// ============================================================================

/** Top-level request sent to start or continue an agent run. */
export interface AgentRunRequest {
  mode: AgentMode;
  conversation_state?: ConversationState;
  invocation_context?: InvocationContext;
  requested_model?: RequestedModel;
  thinking_style?: ThinkingStyle;
  sandbox_policy?: SandboxPolicy;
  user_message?: UserMessage;
  cursor_rules?: CursorRule[];
  agent_skills?: AgentSkill[];
  selected_context?: SelectedContext[];
  mcp_tools?: McpTools;
  hooks_config?: HooksConfigInfo;
  repository_indexing_info?: RepositoryIndexingInfo;
}

export interface RequestedModel {
  model_name: string;
  provider?: string;
  parameters?: RequestedModelParameterValue[];
}

export interface RequestedModelParameterValue {
  key: string;
  value: string | number | boolean;
}

export interface ModelDetails {
  model_name: string;
  provider?: string;
  max_tokens?: number;
  supports_thinking?: boolean;
  supports_images?: boolean;
  supports_tools?: boolean;
}

// ============================================================================
// INVOCATION CONTEXT
// ============================================================================

/** Context about the IDE state and environment when the agent is invoked. */
export interface InvocationContext {
  ide_state?: InvocationContextIdeState;
  github_pr?: InvocationContextGithubPR;
  slack_thread?: InvocationContextSlackThread;
  user_git_context?: UserGitContext;
}

export interface InvocationContextIdeState {
  open_files?: InvocationContextIdeStateFile[];
  active_file?: InvocationContextIdeStateFile;
  workspace_path?: string;
  os_name?: string;
  shell?: string;
  viewed_pull_request?: InvocationContextIdeStateViewedPullRequest;
  terminal_metadata?: TerminalMetadata[];
}

export interface InvocationContextIdeStateFile {
  path: string;
  content?: string;
  cursor_position?: InvocationContextIdeStateFileCursorPosition;
  is_dirty?: boolean;
  language_id?: string;
  total_lines?: number;
}

export interface InvocationContextIdeStateFileCursorPosition {
  line: number;
  character: number;
}

export interface InvocationContextIdeStateViewedPullRequest {
  url: string;
  number: number;
  title?: string;
  base_branch?: string;
  head_branch?: string;
}

export interface InvocationContextGithubPR {
  owner: string;
  repo: string;
  number: number;
  url?: string;
}

export interface InvocationContextSlackThread {
  channel_id: string;
  thread_ts: string;
}

// ============================================================================
// CREDENTIALS
// ============================================================================

export interface ApiKeyCredentials {
  api_key: string;
  base_url?: string;
}

export interface AzureCredentials {
  api_key: string;
  endpoint: string;
  deployment: string;
  api_version?: string;
}

export interface BedrockCredentials {
  region: string;
  access_key_id: string;
  secret_access_key: string;
  session_token?: string;
}

// ============================================================================
// REQUEST CONTEXT
// ============================================================================

export interface RequestContext {
  args: RequestContextArgs;
  env: RequestContextEnv;
}

export interface RequestContextArgs {
  [key: string]: string;
}

export interface RequestContextEnv {
  [key: string]: string;
}

export type RequestContextResult = RequestContextSuccess | RequestContextError | RequestContextRejected;

export interface RequestContextSuccess {
  kind: "success";
  data: unknown;
}

export interface RequestContextError {
  kind: "error";
  message: string;
}

export interface RequestContextRejected {
  kind: "rejected";
  reason: string;
}

// ============================================================================
// CONVERSATION STATE
// ============================================================================

/** Full state of a conversation, including all turns and summaries. */
export interface ConversationState {
  turns: ConversationTurn[];
  summary?: ConversationSummary;
  plan?: ConversationPlan;
  token_details?: ConversationTokenDetails;
  structure?: ConversationStateStructure;
}

export interface ConversationStateStructure {
  version: number;
}

export interface ConversationTurn {
  role: "user" | "assistant" | "system";
  content?: string;
  steps?: ConversationStep[];
  actions?: ConversationAction[];
  structure?: ConversationTurnStructure;
  agent_turn?: AgentConversationTurn;
  shell_turn?: ShellConversationTurn;
}

export interface ConversationTurnStructure {
  version: number;
}

export interface ConversationStep {
  tool_call?: ToolCall;
  assistant_message?: AssistantMessage;
  thinking_message?: ThinkingMessage;
  user_message?: UserMessage;
}

export interface ConversationPlan {
  steps: string[];
  current_step?: number;
}

export interface ConversationSummary {
  content: string;
  turn_count: number;
  archive?: ConversationSummaryArchive;
}

export interface ConversationSummaryArchive {
  summaries: ConversationSummary[];
}

export interface ConversationTokenDetails {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  thinking_tokens?: number;
}

export interface ConversationAction {
  cancel?: CancelAction;
  cancel_subagent?: CancelSubagentAction;
  resume?: ResumeAction;
  summarize?: SummarizeAction;
  execute_plan?: ExecutePlanAction;
  start_plan?: StartPlanAction;
  user_message?: UserMessageAction;
  cursor_position?: CursorPositionAction;
  shell_command?: ShellCommandAction;
  async_ask_question_completion?: AsyncAskQuestionCompletionAction;
}

export interface AgentConversationTurn {
  turn_id: string;
  steps: ConversationStep[];
  structure?: AgentConversationTurnStructure;
}

export interface AgentConversationTurnStructure {
  version: number;
}

export interface ShellConversationTurn {
  command: string;
  output?: string;
  exit_code?: number;
  structure?: ShellConversationTurnStructure;
}

export interface ShellConversationTurnStructure {
  version: number;
}

// ============================================================================
// MESSAGES
// ============================================================================

export interface UserMessage {
  content: string;
  selected_context?: SelectedContext[];
  extra_context?: ExtraContextEntry[];
}

export interface AssistantMessage {
  content: string;
  thinking?: ThinkingDetails;
}

export interface ThinkingMessage {
  content: string;
  details?: ThinkingDetails;
}

export interface ThinkingDetails {
  thinking_text?: string;
  budget_tokens?: number;
}

export interface ExtraContextEntry {
  key: string;
  value: string;
}

// ============================================================================
// STREAMING UPDATES
// ============================================================================

/** Text content delta from the model. */
export interface TextDeltaUpdate {
  delta: string;
}

export interface ThinkingDeltaUpdate {
  delta: string;
}

export interface ThinkingCompletedUpdate {
  full_thinking: string;
}

export interface TokenDeltaUpdate {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  thinking_tokens?: number;
}

export interface HeartbeatUpdate {}

export interface ToolCallStartedUpdate {
  tool_call_id: string;
  tool_name: string;
  args_json?: string;
}

export interface ToolCallCompletedUpdate {
  tool_call_id: string;
  result_json?: string;
  error?: string;
}

export interface ToolCallDeltaUpdate {
  tool_call_id: string;
  args_delta?: string;
}

export interface PartialToolCallUpdate {
  tool_call_id: string;
  tool_name?: string;
  args_delta?: string;
}

export interface StepStartedUpdate {
  step_index: number;
  phase: Phase;
}

export interface StepCompletedUpdate {
  step_index: number;
  timing?: StepTiming;
}

export interface StepTiming {
  start_ms: number;
  end_ms: number;
  duration_ms: number;
}

export interface SummaryStartedUpdate {}

export interface SummaryCompletedUpdate {
  summary: ConversationSummary;
}

export interface SummaryUpdate {
  started?: SummaryStartedUpdate;
  completed?: SummaryCompletedUpdate;
}

export interface TurnEndedUpdate {
  reason: string;
  error?: string;
}

export interface UserMessageAppendedUpdate {
  message: UserMessage;
}

export interface InteractionQuery {
  query_id: string;
  query_type: string;
  payload_json: string;
}

export interface InteractionResponse {
  query_id: string;
  response_json: string;
}

export interface InteractionUpdate {
  query?: InteractionQuery;
  response?: InteractionResponse;
}

export interface PromptSuggestionUpdate {
  suggestions: string[];
}

export interface ShellOutputDeltaUpdate {
  terminal_id: string;
  stdout_delta?: string;
  stderr_delta?: string;
}

// ============================================================================
// TOOL CALL (GENERIC)
// ============================================================================

/** A fully resolved tool call with args and result. */
export interface ToolCall {
  tool_call_id: string;
  tool_name: string;
  args_json: string;
  result_json?: string;
  error?: string;
}

export interface ToolCallDelta {
  tool_call_id: string;
  tool_name?: string;
  args_delta?: string;
}

export interface TruncatedToolCall {
  tool_call_id: string;
  tool_name: string;
  args?: TruncatedToolCallArgs;
  result?: TruncatedToolCallResult;
}

export interface TruncatedToolCallArgs {
  summary: string;
  truncated: boolean;
}

export type TruncatedToolCallResult = TruncatedToolCallSuccess | TruncatedToolCallError;

export interface TruncatedToolCallSuccess {
  kind: "success";
  summary: string;
  truncated: boolean;
}

export interface TruncatedToolCallError {
  kind: "error";
  message: string;
}

// ============================================================================
// FILE TOOLS — Read
// ============================================================================

export interface ReadToolArgs {
  path: string;
  offset?: number;
  limit?: number;
}

export interface ReadRange {
  start_line: number;
  end_line: number;
}

export interface ReadToolCall {
  tool_call_id: string;
  args: ReadToolArgs;
  result?: ReadToolResult;
}

export type ReadToolResult = ReadToolSuccess | ReadToolError;

export interface ReadToolSuccess {
  kind: "success";
  content: string;
  total_lines: number;
  path: string;
}

export interface ReadToolError {
  kind: "error";
  message: string;
}

// ============================================================================
// FILE TOOLS — Edit
// ============================================================================

export interface EditArgs {
  path: string;
  old_string: string;
  new_string: string;
  replace_all?: boolean;
}

export interface EditToolCall {
  tool_call_id: string;
  args: EditArgs;
  result?: EditResult;
}

export interface EditToolCallDelta {
  tool_call_id: string;
  args_delta?: string;
}

export type EditResult =
  | EditSuccess
  | EditError
  | EditFileNotFound
  | EditRejected
  | EditReadPermissionDenied
  | EditWritePermissionDenied;

export interface EditSuccess {
  kind: "success";
  path: string;
  applied_diff?: string;
}

export interface EditError {
  kind: "error";
  message: string;
}

export interface EditFileNotFound {
  kind: "file_not_found";
  path: string;
}

export interface EditRejected {
  kind: "rejected";
  reason: string;
}

export interface EditReadPermissionDenied {
  kind: "read_permission_denied";
  path: string;
}

export interface EditWritePermissionDenied {
  kind: "write_permission_denied";
  path: string;
}

// ============================================================================
// FILE TOOLS — Delete
// ============================================================================

export interface DeleteArgs {
  path: string;
}

export interface DeleteToolCall {
  tool_call_id: string;
  args: DeleteArgs;
  result?: DeleteResult;
}

export type DeleteResult =
  | DeleteSuccess
  | DeleteError
  | DeleteFileNotFound
  | DeleteNotFile
  | DeleteFileBusy
  | DeletePermissionDenied
  | DeleteRejected;

export interface DeleteSuccess {
  kind: "success";
  path: string;
}

export interface DeleteError {
  kind: "error";
  message: string;
}

export interface DeleteFileNotFound {
  kind: "file_not_found";
  path: string;
}

export interface DeleteNotFile {
  kind: "not_file";
  path: string;
}

export interface DeleteFileBusy {
  kind: "file_busy";
  path: string;
}

export interface DeletePermissionDenied {
  kind: "permission_denied";
  path: string;
}

export interface DeleteRejected {
  kind: "rejected";
  reason: string;
}

// ============================================================================
// FILE TOOLS — Glob
// ============================================================================

export interface GlobToolArgs {
  glob_pattern: string;
  target_directory?: string;
}

export interface GlobToolCall {
  tool_call_id: string;
  args: GlobToolArgs;
  result?: GlobToolResult;
}

export type GlobToolResult = GlobToolSuccess | GlobToolError;

export interface GlobToolSuccess {
  kind: "success";
  files: string[];
}

export interface GlobToolError {
  kind: "error";
  message: string;
}

// ============================================================================
// FILE TOOLS — Grep
// ============================================================================

export interface GrepArgs {
  pattern: string;
  path?: string;
  glob?: string;
  type?: string;
  output_mode?: "content" | "files_with_matches" | "count";
  case_insensitive?: boolean;
  multiline?: boolean;
  context_before?: number;
  context_after?: number;
  context?: number;
  head_limit?: number;
  offset?: number;
}

export interface GrepToolCall {
  tool_call_id: string;
  args: GrepArgs;
  result?: GrepResult;
}

export type GrepResult = GrepSuccess | GrepError;

export interface GrepSuccess {
  kind: "success";
  results: GrepUnionResult[];
}

export interface GrepError {
  kind: "error";
  message: string;
}

export type GrepUnionResult = GrepContentResult | GrepFilesResult | GrepCountResult;

export interface GrepContentResult {
  kind: "content";
  matches: GrepContentMatch[];
}

export interface GrepContentMatch {
  path: string;
  line: number;
  content: string;
  context_before?: string[];
  context_after?: string[];
}

export interface GrepFilesResult {
  kind: "files";
  matches: GrepFileMatch[];
}

export interface GrepFileMatch {
  path: string;
}

export interface GrepCountResult {
  kind: "count";
  counts: GrepFileCount[];
}

export interface GrepFileCount {
  path: string;
  count: number;
}

export interface GrepStream {
  delta: GrepUnionResult;
}

// ============================================================================
// FILE TOOLS — Ls
// ============================================================================

export interface LsArgs {
  path: string;
  depth?: number;
}

export interface LsToolCall {
  tool_call_id: string;
  args: LsArgs;
  result?: LsResult;
}

export type LsResult = LsSuccess | LsError | LsRejected | LsTimeout;

export interface LsSuccess {
  kind: "success";
  tree: LsDirectoryTreeNode;
}

export interface LsError {
  kind: "error";
  message: string;
}

export interface LsRejected {
  kind: "rejected";
  reason: string;
}

export interface LsTimeout {
  kind: "timeout";
}

export interface LsDirectoryTreeNode {
  name: string;
  is_directory: boolean;
  children?: LsDirectoryTreeNode[];
  file?: LsDirectoryTreeNodeFile;
}

export interface LsDirectoryTreeNodeFile {
  size_bytes?: number;
  modified_ms?: number;
}

// ============================================================================
// FILE TOOLS — Semantic Search
// ============================================================================

export interface SemSearchToolArgs {
  query: string;
  target_directories?: string[];
  num_results?: number;
}

export interface SemSearchToolCall {
  tool_call_id: string;
  args: SemSearchToolArgs;
  result?: SemSearchToolResult;
}

export type SemSearchToolResult = SemSearchToolSuccess | SemSearchToolError;

export interface SemSearchToolSuccess {
  kind: "success";
  results: string[];
}

export interface SemSearchToolError {
  kind: "error";
  message: string;
}

// ============================================================================
// SHELL
// ============================================================================

export interface ShellArgs {
  command: string;
  working_directory?: string;
  block_until_ms?: number;
  description?: string;
}

export interface ShellToolCall {
  tool_call_id: string;
  args: ShellArgs;
  result?: ShellResult;
}

export interface ShellToolCallDelta {
  tool_call_id: string;
  stdout_delta?: ShellToolCallStdoutDelta;
  stderr_delta?: ShellToolCallStderrDelta;
}

export interface ShellToolCallStdoutDelta {
  delta: string;
}

export interface ShellToolCallStderrDelta {
  delta: string;
}

export type ShellResult =
  | ShellSuccess
  | ShellFailure
  | ShellTimeout
  | ShellRejected
  | ShellPermissionDenied
  | ShellSpawnError;

export interface ShellSuccess {
  kind: "success";
  exit_code: number;
  stdout: string;
  stderr: string;
}

export interface ShellFailure {
  kind: "failure";
  exit_code: number;
  stdout: string;
  stderr: string;
}

export interface ShellTimeout {
  kind: "timeout";
  stdout: string;
  stderr: string;
  pid?: number;
  output_file?: string;
}

export interface ShellRejected {
  kind: "rejected";
  reason: string;
}

export interface ShellPermissionDenied {
  kind: "permission_denied";
  command: string;
}

export interface ShellSpawnError {
  kind: "spawn_error";
  message: string;
}

export interface ShellOutput {
  stdout: string;
  stderr: string;
  exit_code?: number;
}

export interface ShellPartialResult {
  stdout: string;
  stderr: string;
  running: boolean;
  pid?: number;
}

export interface ShellCommand {
  command: string;
  working_directory?: string;
}

export enum ShellAbortReason {
  UNSPECIFIED = 0,
  USER_CANCELLED = 1,
  TIMEOUT = 2,
  ERROR = 3,
}

export interface ShellStream {
  start?: ShellStreamStart;
  stdout?: ShellStreamStdout;
  stderr?: ShellStreamStderr;
  exit?: ShellStreamExit;
  backgrounded?: ShellStreamBackgrounded;
}

export interface ShellStreamStart {
  pid: number;
  command: string;
}

export interface ShellStreamStdout {
  data: string;
}

export interface ShellStreamStderr {
  data: string;
}

export interface ShellStreamExit {
  exit_code: number;
}

export interface ShellStreamBackgrounded {
  pid: number;
  output_file: string;
}

export interface BackgroundShellSpawnArgs {
  command: string;
  working_directory?: string;
}

export interface BackgroundShellSpawnResult {
  success?: BackgroundShellSpawnSuccess;
  error?: BackgroundShellSpawnError;
}

export interface BackgroundShellSpawnSuccess {
  pid: number;
  output_file: string;
}

export interface BackgroundShellSpawnError {
  message: string;
}

export interface WriteShellStdinArgs {
  pid: number;
  data: string;
}

export interface WriteShellStdinToolCall {
  tool_call_id: string;
  args: WriteShellStdinArgs;
  result?: WriteShellStdinResult;
}

export type WriteShellStdinResult = WriteShellStdinSuccess | WriteShellStdinError;

export interface WriteShellStdinSuccess {
  kind: "success";
}

export interface WriteShellStdinError {
  kind: "error";
  message: string;
}

export interface ShellCommandAction {
  command: string;
  working_directory?: string;
}

export interface ShellCommandParsingResult {
  commands: ShellCommandParsingResultExecutableCommand[];
}

export interface ShellCommandParsingResultExecutableCommand {
  executable: string;
  args: ShellCommandParsingResultExecutableCommandArg[];
  raw: string;
}

export interface ShellCommandParsingResultExecutableCommandArg {
  value: string;
  is_flag: boolean;
}

export interface TerminalMetadata {
  terminal_id: string;
  name?: string;
  cwd?: string;
  commands?: TerminalMetadataCommand[];
}

export interface TerminalMetadataCommand {
  command: string;
  exit_code?: number;
  timestamp_ms?: number;
}

// ============================================================================
// USER INTERACTION — Ask Question
// ============================================================================

export interface AskQuestionArgs {
  questions: AskQuestionArgsQuestion[];
  title?: string;
}

export interface AskQuestionArgsQuestion {
  id: string;
  prompt: string;
  options: AskQuestionArgsOption[];
  allow_multiple?: boolean;
}

export interface AskQuestionArgsOption {
  id: string;
  label: string;
}

export interface AskQuestionToolCall {
  tool_call_id: string;
  args: AskQuestionArgs;
  result?: AskQuestionResult;
}

export type AskQuestionResult =
  | AskQuestionSuccess
  | AskQuestionError
  | AskQuestionRejected
  | AskQuestionAsync;

export interface AskQuestionSuccess {
  kind: "success";
  answers: AskQuestionSuccessAnswer[];
}

export interface AskQuestionSuccessAnswer {
  question_id: string;
  selected_option_ids: string[];
}

export interface AskQuestionError {
  kind: "error";
  message: string;
}

export interface AskQuestionRejected {
  kind: "rejected";
  reason: string;
}

export interface AskQuestionAsync {
  kind: "async";
  query_id: string;
}

export interface AskQuestionInteractionQuery {
  query_id: string;
  args: AskQuestionArgs;
}

export interface AskQuestionInteractionResponse {
  query_id: string;
  answers: AskQuestionSuccessAnswer[];
}

export interface AsyncAskQuestionCompletionAction {
  query_id: string;
  answers: AskQuestionSuccessAnswer[];
}

// ============================================================================
// USER INTERACTION — Switch Mode
// ============================================================================

export interface SwitchModeArgs {
  target_mode_id: string;
  explanation?: string;
}

export interface SwitchModeToolCall {
  tool_call_id: string;
  args: SwitchModeArgs;
  result?: SwitchModeResult;
}

export type SwitchModeResult = SwitchModeSuccess | SwitchModeError | SwitchModeRejected;

export interface SwitchModeSuccess {
  kind: "success";
}

export interface SwitchModeError {
  kind: "error";
  message: string;
}

export interface SwitchModeRejected {
  kind: "rejected";
  reason: string;
}

export interface SwitchModeRequestQuery {
  query_id: string;
  target_mode_id: string;
  explanation?: string;
}

export interface SwitchModeRequestResponse {
  query_id: string;
  approved?: SwitchModeRequestResponseApproved;
  rejected?: SwitchModeRequestResponseRejected;
}

export interface SwitchModeRequestResponseApproved {}

export interface SwitchModeRequestResponseRejected {
  reason: string;
}

// ============================================================================
// TASK / SUBAGENT
// ============================================================================

export enum SubagentType {
  UNSPECIFIED = 0,
  BASH = 1,
  BROWSER_USE = 2,
  COMPUTER_USE = 3,
  CUSTOM = 4,
  DEBUG = 5,
  EXPLORE = 6,
  MEDIA_REVIEW = 7,
  SHELL = 8,
  VM_SETUP_HELPER = 9,
}

export interface TaskArgs {
  prompt: string;
  description?: string;
  subagent_type?: SubagentType;
  model?: string;
  readonly?: boolean;
  run_in_background?: boolean;
  resume?: string;
  attachments?: string[];
}

export interface TaskToolCall {
  tool_call_id: string;
  args: TaskArgs;
  result?: TaskResult;
}

export interface TaskToolCallDelta {
  tool_call_id: string;
  args_delta?: string;
}

export type TaskResult = TaskSuccess | TaskError;

export interface TaskSuccess {
  kind: "success";
  output: string;
  agent_id?: string;
}

export interface TaskError {
  kind: "error";
  message: string;
}

export interface SubagentPersistedState {
  agent_id: string;
  subagent_type: SubagentType;
  conversation_state?: ConversationState;
  is_running: boolean;
}

export interface SubagentStartRequestQuery {
  query_id: string;
  subagent_type: SubagentType;
  prompt: string;
}

export interface SubagentStartRequestResponse {
  query_id: string;
  agent_id: string;
}

export interface SubagentStopRequestQuery {
  query_id: string;
  agent_id: string;
}

export interface SubagentStopRequestResponse {
  query_id: string;
  stopped: boolean;
}

export interface CustomSubagent {
  name: string;
  prompt: string;
  permission_mode?: CustomSubagentPermissionMode;
}

export interface CustomSubagentPermissionMode {
  allow_tools?: string[];
  deny_tools?: string[];
}

// ============================================================================
// TODO
// ============================================================================

export interface TodoItem {
  id: string;
  content: string;
  status: TodoStatus;
}

export interface UpdateTodosArgs {
  todos: TodoItem[];
  merge?: boolean;
}

export interface UpdateTodosToolCall {
  tool_call_id: string;
  args: UpdateTodosArgs;
  result?: UpdateTodosResult;
}

export type UpdateTodosResult = UpdateTodosSuccess | UpdateTodosError;

export interface UpdateTodosSuccess {
  kind: "success";
}

export interface UpdateTodosError {
  kind: "error";
  message: string;
}

export interface ReadTodosArgs {}

export interface ReadTodosToolCall {
  tool_call_id: string;
  args: ReadTodosArgs;
  result?: ReadTodosResult;
}

export type ReadTodosResult = ReadTodosSuccess | ReadTodosError;

export interface ReadTodosSuccess {
  kind: "success";
  todos: TodoItem[];
}

export interface ReadTodosError {
  kind: "error";
  message: string;
}

// ============================================================================
// WEB — Fetch
// ============================================================================

export interface WebFetchArgs {
  url: string;
}

export interface WebFetchToolCall {
  tool_call_id: string;
  args: WebFetchArgs;
  result?: WebFetchResult;
}

export type WebFetchResult = WebFetchSuccess | WebFetchError | WebFetchRejected;

export interface WebFetchSuccess {
  kind: "success";
  content: string;
  url: string;
}

export interface WebFetchError {
  kind: "error";
  message: string;
}

export interface WebFetchRejected {
  kind: "rejected";
  reason: string;
}

export interface WebFetchRequestQuery {
  query_id: string;
  url: string;
}

export interface WebFetchRequestResponse {
  query_id: string;
  approved?: WebFetchRequestResponseApproved;
  rejected?: WebFetchRequestResponseRejected;
}

export interface WebFetchRequestResponseApproved {}

export interface WebFetchRequestResponseRejected {
  reason: string;
}

// ============================================================================
// WEB — Search
// ============================================================================

export interface WebSearchArgs {
  search_term: string;
  explanation?: string;
}

export interface WebSearchToolCall {
  tool_call_id: string;
  args: WebSearchArgs;
  result?: WebSearchResult;
}

export type WebSearchResult = WebSearchSuccess | WebSearchError | WebSearchRejected;

export interface WebSearchSuccess {
  kind: "success";
  content: string;
  references: WebSearchReference[];
}

export interface WebSearchError {
  kind: "error";
  message: string;
}

export interface WebSearchRejected {
  kind: "rejected";
  reason: string;
}

export interface WebSearchReference {
  url: string;
  title?: string;
  snippet?: string;
}

export interface WebSearchRequestQuery {
  query_id: string;
  search_term: string;
}

export interface WebSearchRequestResponse {
  query_id: string;
  approved?: WebSearchRequestResponseApproved;
  rejected?: WebSearchRequestResponseRejected;
}

export interface WebSearchRequestResponseApproved {}

export interface WebSearchRequestResponseRejected {
  reason: string;
}

// ============================================================================
// WEB — Generic Fetch (legacy)
// ============================================================================

export interface FetchArgs {
  url: string;
}

export interface FetchToolCall {
  tool_call_id: string;
  args: FetchArgs;
  result?: FetchResult;
}

export type FetchResult = FetchSuccess | FetchError;

export interface FetchSuccess {
  kind: "success";
  content: string;
}

export interface FetchError {
  kind: "error";
  message: string;
}

// ============================================================================
// DIAGNOSTICS
// ============================================================================

export interface DiagnosticsArgs {
  path: string;
}

export type DiagnosticsResult =
  | DiagnosticsSuccess
  | DiagnosticsError
  | DiagnosticsFileNotFound
  | DiagnosticsPermissionDenied
  | DiagnosticsRejected;

export interface DiagnosticsSuccess {
  kind: "success";
  diagnostics: DiagnosticItem[];
}

export interface DiagnosticsError {
  kind: "error";
  message: string;
}

export interface DiagnosticsFileNotFound {
  kind: "file_not_found";
  path: string;
}

export interface DiagnosticsPermissionDenied {
  kind: "permission_denied";
  path: string;
}

export interface DiagnosticsRejected {
  kind: "rejected";
  reason: string;
}

export interface Diagnostic {
  items: DiagnosticItem[];
}

export interface DiagnosticItem {
  message: string;
  severity: DiagnosticSeverity;
  range: DiagnosticRange;
  source?: string;
  code?: string;
}

export interface DiagnosticRange {
  start: Position;
  end: Position;
}

export interface FileDiagnostics {
  path: string;
  diagnostics: DiagnosticItem[];
}

export interface ReadLintsToolArgs {
  paths?: string[];
}

export interface ReadLintsToolCall {
  tool_call_id: string;
  args: ReadLintsToolArgs;
  result?: ReadLintsToolResult;
}

export type ReadLintsToolResult = ReadLintsToolSuccess | ReadLintsToolError;

export interface ReadLintsToolSuccess {
  kind: "success";
  file_diagnostics: FileDiagnostics[];
}

export interface ReadLintsToolError {
  kind: "error";
  message: string;
}

// ============================================================================
// PLAN
// ============================================================================

export interface CreatePlanArgs {
  plan: string;
}

export interface CreatePlanToolCall {
  tool_call_id: string;
  args: CreatePlanArgs;
  result?: CreatePlanResult;
}

export type CreatePlanResult = CreatePlanSuccess | CreatePlanError;

export interface CreatePlanSuccess {
  kind: "success";
}

export interface CreatePlanError {
  kind: "error";
  message: string;
}

export interface CreatePlanRequestQuery {
  query_id: string;
  plan: string;
}

export interface CreatePlanRequestResponse {
  query_id: string;
  approved: boolean;
}

// ============================================================================
// IMAGE
// ============================================================================

export interface GenerateImageArgs {
  description: string;
  filename?: string;
  reference_image_paths?: string[];
}

export interface GenerateImageToolCall {
  tool_call_id: string;
  args: GenerateImageArgs;
  result?: GenerateImageResult;
}

export type GenerateImageResult = GenerateImageSuccess | GenerateImageError;

export interface GenerateImageSuccess {
  kind: "success";
  path: string;
}

export interface GenerateImageError {
  kind: "error";
  message: string;
}

export interface ImageProto {
  data: Uint8Array;
  mime_type: string;
  dimension?: ImageProtoDimension;
}

export interface ImageProtoDimension {
  width: number;
  height: number;
}

// ============================================================================
// MCP
// ============================================================================

export interface McpArgs {
  server: string;
  tool_name: string;
  arguments?: Record<string, unknown>;
}

export interface McpToolCall {
  tool_call_id: string;
  args: McpArgs;
  result?: McpResult;
}

export type McpResult = McpSuccess | McpError | McpRejected | McpPermissionDenied;

export interface McpSuccess {
  kind: "success";
  content: McpToolResultContentItem[];
}

export interface McpError {
  kind: "error";
  message: string;
}

export interface McpRejected {
  kind: "rejected";
  reason: string;
}

export interface McpPermissionDenied {
  kind: "permission_denied";
  server: string;
  tool_name: string;
}

export interface McpDescriptor {
  server_name: string;
  tools: McpToolDescriptor[];
  instructions?: McpInstructions;
  file_system_options?: McpFileSystemOptions;
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  input_schema?: Record<string, unknown>;
}

export interface McpToolDescriptor {
  server_name: string;
  tool: McpToolDefinition;
}

export interface McpTools {
  descriptors: McpDescriptor[];
}

export interface McpInstructions {
  text: string;
}

export interface McpFileSystemOptions {
  folder_path: string;
  server_use_instructions?: string;
}

export interface McpToolResult {
  content: McpToolResultContentItem[];
  is_error?: boolean;
}

export interface McpToolResultContentItem {
  text?: McpTextContent;
  image?: McpImageContent;
}

export interface McpTextContent {
  text: string;
}

export interface McpImageContent {
  data: string;
  mime_type: string;
}

export interface McpToolError {
  message: string;
}

export interface McpToolNotFound {
  server: string;
  tool_name: string;
}

// ============================================================================
// MCP — Auth
// ============================================================================

export interface McpAuthArgs {
  server: string;
}

export interface McpAuthToolCall {
  tool_call_id: string;
  args: McpAuthArgs;
  result?: McpAuthResult;
}

export type McpAuthResult = McpAuthSuccess | McpAuthError | McpAuthRejected;

export interface McpAuthSuccess {
  kind: "success";
}

export interface McpAuthError {
  kind: "error";
  message: string;
}

export interface McpAuthRejected {
  kind: "rejected";
  reason: string;
}

export interface McpAuthRequestQuery {
  query_id: string;
  server: string;
}

export interface McpAuthRequestResponse {
  query_id: string;
  approved?: McpAuthRequestResponseApproved;
  rejected?: McpAuthRequestResponseRejected;
}

export interface McpAuthRequestResponseApproved {}

export interface McpAuthRequestResponseRejected {
  reason: string;
}

// ============================================================================
// MCP — Resources
// ============================================================================

export interface ListMcpResourcesExecArgs {
  server: string;
}

export interface ListMcpResourcesToolCall {
  tool_call_id: string;
  args: ListMcpResourcesExecArgs;
  result?: ListMcpResourcesExecResult;
}

export type ListMcpResourcesExecResult =
  | ListMcpResourcesSuccess
  | ListMcpResourcesError
  | ListMcpResourcesRejected;

export interface ListMcpResourcesSuccess {
  kind: "success";
  resources: ListMcpResourcesExecResultMcpResource[];
}

export interface ListMcpResourcesExecResultMcpResource {
  uri: string;
  name: string;
  description?: string;
  mime_type?: string;
}

export interface ListMcpResourcesError {
  kind: "error";
  message: string;
}

export interface ListMcpResourcesRejected {
  kind: "rejected";
  reason: string;
}

export interface ReadMcpResourceExecArgs {
  server: string;
  uri: string;
  download_path?: string;
}

export interface ReadMcpResourceToolCall {
  tool_call_id: string;
  args: ReadMcpResourceExecArgs;
  result?: ReadMcpResourceExecResult;
}

export type ReadMcpResourceExecResult =
  | ReadMcpResourceSuccess
  | ReadMcpResourceError
  | ReadMcpResourceNotFound
  | ReadMcpResourceRejected;

export interface ReadMcpResourceSuccess {
  kind: "success";
  content: string;
}

export interface ReadMcpResourceError {
  kind: "error";
  message: string;
}

export interface ReadMcpResourceNotFound {
  kind: "not_found";
  uri: string;
}

export interface ReadMcpResourceRejected {
  kind: "rejected";
  reason: string;
}

// ============================================================================
// DIFFS AND EDITS
// ============================================================================

export interface ApplyAgentDiffArgs {
  path: string;
  diff: string;
}

export interface ApplyAgentDiffToolCall {
  tool_call_id: string;
  args: ApplyAgentDiffArgs;
  result?: ApplyAgentDiffResult;
}

export type ApplyAgentDiffResult = ApplyAgentDiffSuccess | ApplyAgentDiffError;

export interface ApplyAgentDiffSuccess {
  kind: "success";
  path: string;
}

export interface ApplyAgentDiffError {
  kind: "error";
  message: string;
}

export enum AppliedAgentChangeType {
  UNSPECIFIED = 0,
  CREATED = 1,
  MODIFIED = 2,
  DELETED = 3,
}

export interface AppliedAgentChange {
  path: string;
  change_type: AppliedAgentChangeType;
}

export interface AiAttributionArgs {
  path: string;
}

export interface AiAttributionToolCall {
  tool_call_id: string;
  args: AiAttributionArgs;
  result?: AiAttributionResult;
}

export type AiAttributionResult = AiAttributionSuccess | AiAttributionError;

export interface AiAttributionSuccess {
  kind: "success";
}

export interface AiAttributionError {
  kind: "error";
  message: string;
}

export interface PrecomputedHumanChange {
  path: string;
  rendered_diff?: PrecomputedHumanChangeRenderedDiff;
}

export interface PrecomputedHumanChangeRenderedDiff {
  content: string;
}

// ============================================================================
// CONTEXT SELECTIONS
// ============================================================================

/** A piece of context explicitly selected by the user (via @ mentions, etc). */
export interface SelectedContext {
  file?: SelectedFile;
  folder?: SelectedFolder;
  document?: SelectedDocument;
  code_selection?: SelectedCodeSelection;
  terminal?: SelectedTerminal;
  terminal_selection?: SelectedTerminalSelection;
  image?: SelectedImage;
  video?: SelectedVideo;
  git_diff?: SelectedGitDiff;
  git_commit?: SelectedGitCommit;
  git_diff_branch_to_main?: SelectedGitDiffFromBranchToMain;
  git_pr_diff?: SelectedGitPRDiffSelection;
  pull_request?: SelectedPullRequest;
  past_chat?: SelectedPastChat;
  external_link?: SelectedExternalLink;
  documentation?: SelectedDocumentation;
  browser?: SelectedBrowser;
  ui_element?: SelectedUIElement;
  cursor_rule?: SelectedCursorRule;
  cursor_command?: SelectedCursorCommand;
  console_log?: SelectedConsoleLog;
  subagent?: SelectedSubagent;
}

export interface SelectedFile {
  path: string;
  content?: string;
  range?: Range;
}

export interface SelectedFolder {
  path: string;
}

export interface SelectedDocument {
  path: string;
  content?: string;
  blob?: SelectedDocumentBlobIdWithData;
}

export interface SelectedDocumentBlobIdWithData {
  blob_id: string;
  data?: Uint8Array;
}

export interface SelectedCodeSelection {
  path: string;
  content: string;
  range: Range;
  language_id?: string;
}

export interface SelectedTerminal {
  terminal_id: string;
  content?: string;
}

export interface SelectedTerminalSelection {
  terminal_id: string;
  content: string;
}

export interface SelectedImage {
  path?: string;
  url?: string;
  blob?: SelectedImageBlobIdWithData;
  dimension?: SelectedImageDimension;
}

export interface SelectedImageBlobIdWithData {
  blob_id: string;
  data?: Uint8Array;
}

export interface SelectedImageDimension {
  width: number;
  height: number;
}

export interface SelectedVideo {
  path?: string;
  url?: string;
  blob?: SelectedVideoBlobIdWithData;
}

export interface SelectedVideoBlobIdWithData {
  blob_id: string;
  data?: Uint8Array;
}

export interface SelectedGitDiff {
  diff: string;
  path?: string;
}

export interface SelectedGitCommit {
  hash: string;
  message?: string;
  diff?: string;
}

export interface SelectedGitDiffFromBranchToMain {
  branch: string;
  main_branch: string;
  diff: string;
}

export interface SelectedGitPRDiffSelection {
  pr_number: number;
  diff: string;
}

export interface SelectedPullRequest {
  url: string;
  number: number;
  title?: string;
}

export interface SelectedPastChat {
  chat_id: string;
  title?: string;
  content?: string;
}

export interface SelectedExternalLink {
  url: string;
  title?: string;
  content?: string;
}

export interface SelectedDocumentation {
  url: string;
  title?: string;
  content?: string;
}

export interface SelectedBrowser {
  url: string;
  content?: string;
}

export interface SelectedUIElement {
  selector: string;
  content?: string;
  screenshot?: Uint8Array;
}

export interface SelectedCursorRule {
  name: string;
  content: string;
}

export interface SelectedCursorCommand {
  command: string;
  args?: string;
}

export interface SelectedConsoleLog {
  content: string;
}

export interface SelectedSubagent {
  agent_id: string;
  content?: string;
}

// ============================================================================
// FILE STATE
// ============================================================================

export interface FileState {
  path: string;
  content: string;
  is_dirty: boolean;
  language_id?: string;
  version?: number;
  structure?: FileStateStructure;
}

export interface FileStateStructure {
  version: number;
}

// ============================================================================
// GIT
// ============================================================================

export interface GitRepoInfo {
  root_path: string;
  current_branch?: string;
  remote_url?: string;
  is_dirty?: boolean;
}

export interface UserGitContext {
  repos: GitRepoInfo[];
  user_name?: string;
  user_email?: string;
}

// ============================================================================
// CURSOR RULES / SKILLS
// ============================================================================

export enum CursorRuleType {
  UNSPECIFIED = 0,
  GLOBAL = 1,
  FILE_GLOBS = 2,
  AGENT_FETCHED = 3,
  MANUALLY_ATTACHED = 4,
}

export interface CursorRule {
  name: string;
  content: string;
  type: CursorRuleType;
  source?: CursorRuleSource;
}

export interface CursorRuleSource {
  path?: string;
  url?: string;
}

export interface CursorRuleTypeGlobal {}

export interface CursorRuleTypeFileGlobs {
  globs: string[];
}

export interface CursorRuleTypeAgentFetched {
  url: string;
}

export interface CursorRuleTypeManuallyAttached {
  path: string;
}

export interface CursorPackage {
  name: string;
  version?: string;
  type: PackageType;
  prompts?: CursorPackagePrompt[];
}

export interface CursorPackagePrompt {
  content: string;
}

export interface AgentSkill {
  name: string;
  descriptor: SkillDescriptor;
  options?: SkillOptions;
}

export interface SkillDescriptor {
  path: string;
  description?: string;
}

export interface SkillOptions {
  auto_invoke?: boolean;
}

// ============================================================================
// SANDBOX / NETWORK POLICY
// ============================================================================

export enum SandboxPolicyType {
  UNSPECIFIED = 0,
  NONE = 1,
  PERMISSIVE = 2,
  RESTRICTIVE = 3,
}

export interface SandboxPolicy {
  type: SandboxPolicyType;
  network_policy?: NetworkPolicy;
  merge_sources?: SandboxPolicyMergeSources;
}

export interface SandboxPolicyMergeSources {
  sources: string[];
}

export enum NetworkPolicyDefaultAction {
  ALLOW = 0,
  DENY = 1,
}

export interface NetworkPolicy {
  default_action: NetworkPolicyDefaultAction;
  allowed_hosts?: string[];
  denied_hosts?: string[];
  logging?: NetworkPolicyLoggingConfig;
}

export interface NetworkPolicyLoggingConfig {
  enabled: boolean;
  log_blocked?: boolean;
  log_allowed?: boolean;
}

// ============================================================================
// ACTIONS (UI / conversation control)
// ============================================================================

export interface CancelAction {
  reason?: string;
}

export interface CancelSubagentAction {
  agent_id: string;
  reason?: string;
}

export interface ResumeAction {
  agent_id: string;
  message?: string;
}

export interface SummarizeAction {}

export interface ExecutePlanAction {
  plan_index?: number;
}

export interface StartPlanAction {}

export interface UserMessageAction {
  content: string;
}

export interface CursorPositionAction {
  path: string;
  position: Position;
}

// ============================================================================
// HOOKS
// ============================================================================

export interface HooksConfigInfo {
  has_pre_tool_use?: boolean;
  has_post_tool_use?: boolean;
  has_post_tool_use_failure?: boolean;
  has_pre_compact?: boolean;
}

export interface PreToolUseRequestQuery {
  query_id: string;
  tool_name: string;
  args_json: string;
}

export interface PreToolUseRequestResponse {
  query_id: string;
  approved: boolean;
  modified_args_json?: string;
  rejection_reason?: string;
}

export interface PostToolUseRequestQuery {
  query_id: string;
  tool_name: string;
  args_json: string;
  result_json: string;
}

export interface PostToolUseRequestResponse {
  query_id: string;
  acknowledged: boolean;
}

export interface PostToolUseFailureRequestQuery {
  query_id: string;
  tool_name: string;
  args_json: string;
  error: string;
}

export interface PostToolUseFailureRequestResponse {
  query_id: string;
  acknowledged: boolean;
}

export interface PreCompactRequestQuery {
  query_id: string;
}

export interface PreCompactRequestResponse {
  query_id: string;
  approved: boolean;
}

// ============================================================================
// REFLECT
// ============================================================================

export interface ReflectArgs {
  prompt: string;
}

export interface ReflectToolCall {
  tool_call_id: string;
  args: ReflectArgs;
  result?: ReflectResult;
}

export type ReflectResult = ReflectSuccess | ReflectError;

export interface ReflectSuccess {
  kind: "success";
  content: string;
}

export interface ReflectError {
  kind: "error";
  message: string;
}

// ============================================================================
// MISC
// ============================================================================

export interface OutputLocation {
  path?: string;
  terminal_id?: string;
}

export interface SimulatedMsgReason {
  reason: string;
}

export interface TimeoutBehavior {
  timeout_ms: number;
  action: "cancel" | "background";
}

export interface RequestedFilePathRejectedReason {
  path: string;
  reason: string;
}

export interface RepositoryIndexingInfo {
  is_indexed: boolean;
  is_indexing: boolean;
  indexed_file_count?: number;
  total_file_count?: number;
}

export interface RecentlyAddedPlugin {
  name: string;
  capabilities?: RecentlyAddedPluginCapabilityDescriptor[];
}

export interface RecentlyAddedPluginCapabilityDescriptor {
  name: string;
  description?: string;
}
