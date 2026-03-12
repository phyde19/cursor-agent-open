# Cursor Agent (Open)

A hobby reimplementation of a Cursor-style AI agent system, vibe-coded in TypeScript.

Cursor is an AI-powered code editor built on VS Code. Its "agent mode" lets an AI model — Claude, GPT-4, whatever — read your code, edit files, run shell commands, search codebases, and more. All of that is orchestrated through a sophisticated system of prompts, tool definitions, and a tight loop between the model and the local filesystem.

This project is a from-scratch attempt to build something that works the same way — inspired by how Cursor's agent behaves, the tool schemas it uses, and the patterns we observed while using it. It's a learning project: we wanted to understand what really happens between "I typed a message" and "the AI edited my file."

## How does the real Cursor work?

There are three pieces, and they can be on different machines:

```
┌──────────────────────┐     ┌──────────────────────┐     ┌──────────────────────┐
│   Your IDE           │     │   Cursor's Cloud      │     │   Remote Server      │
│   (Windows / Mac)    │     │   (api2.cursor.sh)    │     │   (Linux / Mac)      │
│                      │     │                       │     │                       │
│  Electron app        │────▶│  Multi-model proxy    │────▶│  cursor-agent ext    │
│  UI, chat, model     │     │  Billing, routing     │     │  Tool execution      │
│  selection           │     │  API key management   │     │  File I/O, shell,    │
│                      │◀────│  "Auto" → real model  │◀────│  ripgrep, search     │
└──────────────────────┘     └──────────────────────┘     └──────────────────────┘
```

**Your IDE (Windows/Mac)** — The Electron app. It handles the UI, model selection, chat interface, and routes API calls through Cursor's backend. When you pick "Auto" as a model, it goes to the cloud and the cloud decides which model to actually use.

**Cursor's Cloud (`api2.cursor.sh`)** — A multi-model proxy. It handles billing, model routing ("Auto" resolves to a specific model server-side based on task complexity), and API key management. Your local agent code is model-agnostic — it never talks to Anthropic or OpenAI directly.

**The Remote Server (Linux/Mac)** — When you use SSH remote development, the agent extension runs *here*, directly on the machine with the filesystem. This is where all the tools actually execute. The `cursor-agent` extension is the brain; `@anthropic-ai/claude-agent-sdk` provides the local tool execution engine (ripgrep, file I/O, bash). The VS Code UI is just a thin shell at this point.

This is why Cursor feels fast even on massive remote codebases — the tools run locally on the server, right next to the files. Only the model API calls leave the machine.

## Architecture of this reimplementation

```
cursor-agent-open/
├── src/
│   ├── cli.ts                    # CLI entry point (commander-based)
│   ├── index.ts                  # Public API exports
│   ├── agent/
│   │   ├── orchestrator.ts       # The core loop: prompt → model → tools → repeat
│   │   ├── conversation.ts       # Message history tracking
│   │   └── modes.ts              # Agent / Plan / Ask / Debug mode definitions
│   ├── model/
│   │   ├── types.ts              # Shared message / stream types
│   │   ├── provider.ts           # Abstract provider interface + factory
│   │   ├── anthropic.ts          # Anthropic Claude adapter
│   │   └── openai-compat.ts      # OpenAI-compatible adapter (GPT-4, etc.)
│   ├── prompt/
│   │   ├── system-prompt.ts      # The full system prompt template (~10K tokens)
│   │   ├── tool-definitions.ts   # JSON schemas for all 20 tools
│   │   └── context-templates.ts  # User info, open files, terminal state injection
│   ├── protocol/
│   │   └── types.ts              # 416 reconstructed agent.v1 protobuf types
│   └── tools/
│       ├── registry.ts           # Tool name → handler mapping
│       ├── read.ts               # Read files from disk
│       ├── write.ts              # Write / create files
│       ├── str-replace.ts        # Exact string replacement in files
│       ├── delete.ts             # Delete files
│       ├── shell.ts              # Execute shell commands
│       ├── grep.ts               # Ripgrep-powered search
│       ├── glob.ts               # File pattern matching
│       ├── semantic-search.ts    # Semantic code search (keyword fallback)
│       ├── read-lints.ts         # Read linter diagnostics
│       ├── todo-write.ts         # Structured task list management
│       ├── ask-question.ts       # Structured multi-choice prompts
│       ├── web-fetch.ts          # Fetch and convert web pages
│       ├── web-search.ts         # Web search
│       ├── edit-notebook.ts      # Jupyter notebook cell editing
│       ├── generate-image.ts     # Image generation from text
│       └── create-plan.ts        # Plan creation (plan mode)
├── config/
│   └── default.json              # Default configuration
├── package.json
└── tsconfig.json
```

The code is intentionally straightforward. No dependency injection frameworks, no abstract factory patterns, no cleverness. You should be able to trace a request from `cli.ts` → `orchestrator.ts` → model → tool → back in a single reading session.

## The Agent Loop

This is the heart of the whole system. Everything else exists to support this loop.

### Step 1: System Prompt Construction

The system prompt is a massive, carefully crafted document — roughly 10,000 tokens — that defines everything about the agent's behavior. It's not a loose description. It's a behavioral contract.

The prompt is built from parameterized templates and includes sections wrapped in XML-like tags:

- `<tone_and_style>` — How to communicate (no emoji unless asked, prefer editing over creating files)
- `<tool_calling>` — Rules for when and how to use each tool
- `<making_code_changes>` — "Read before editing," "don't add narration comments," etc.
- `<committing_changes_with_git>` — Never force-push, never skip hooks, only commit when asked
- `<mode_selection>` — When to proactively switch to a different mode
- `<citing_code>` — Exactly how to format code references (line numbers, file paths)

It's parameterized with the OS, shell, workspace path, current mode, today's date, and more. This is how the model "knows" it's on Linux vs macOS, or working in a git repo vs not.

### Step 2: Tool Definitions

Twenty tools are sent to the model as JSON schemas. Each one has a name, description, and full input schema. The model sees these as callable functions:

| Tool | What it does |
|------|-------------|
| `Read` | Read files from disk (with optional line offset/limit) |
| `Write` | Create or overwrite files |
| `StrReplace` | Find-and-replace exact strings in files |
| `Delete` | Delete files |
| `Shell` | Execute shell commands (with background support) |
| `Grep` | Ripgrep-powered regex search across the codebase |
| `Glob` | Find files by name patterns |
| `SemanticSearch` | Search code by meaning, not exact text |
| `ReadLints` | Get linter errors for specific files |
| `EditNotebook` | Edit Jupyter notebook cells |
| `TodoWrite` | Create/update structured task lists |
| `SwitchMode` | Switch between Agent/Plan/Ask/Debug modes |
| `Task` | Spawn a sub-agent for complex tasks |
| `AskQuestion` | Present structured choices to the user |
| `WebSearch` | Search the web for current information |
| `WebFetch` | Fetch and parse web pages |
| `GenerateImage` | Generate images from text descriptions |
| `CallMcpTool` | Call tools from MCP servers |
| `FetchMcpResource` | Read resources from MCP servers |
| `CreatePlan` | Create implementation plans (plan mode) |

Different modes get different subsets. Ask mode only gets read and search tools. Debug mode adds shell. Agent mode gets everything.

### Step 3: Context Injection

Before each turn, context gets injected into the user message as XML blocks:

- `<user_info>` — OS, shell, workspace path, git status, current date
- `<open_and_recently_viewed_files>` — What files are open in the editor, where the cursor is
- `<terminal_files_information>` — Current terminal state, running commands, output
- `<agent_skills>` — Available skill definitions for specialized tasks

This is how the model "knows" what you're looking at. It doesn't have eyes. It has structured metadata injected alongside your message.

### Step 4: The Loop

Here's the actual execution flow:

```
User message
     │
     ▼
┌─────────────┐
│ Build system │
│ prompt +     │
│ inject       │
│ context      │
└──────┬──────┘
       │
       ▼
┌─────────────┐     tool_use blocks     ┌──────────────┐
│ Send to      │───────────────────────▶│ Execute each  │
│ model API    │                         │ tool, collect │
│ (streaming)  │◀───────────────────────│ results       │
└──────┬──────┘     tool_result msgs     └──────────────┘
       │
       │ text response (no tool calls)
       ▼
┌─────────────┐
│ Return final │
│ text to user │
└─────────────┘
```

In code, this is the `Orchestrator.run()` method. It's a loop: send messages to the model, check if the response contains tool_use blocks. If yes, execute each tool, push the results back as tool_result messages, and call the model again. If no, we're done. There's a `maxTurns` limit (default 50) to prevent runaway loops.

### Step 5: Streaming

Model responses stream token-by-token. Text deltas write directly to stdout in real-time — this is why you see the agent "typing." Tool use announcements appear as they start. Extended thinking tokens (Claude's chain-of-thought) are shown in verbose mode.

The streaming events are:
- `text_delta` — A chunk of the model's text response
- `thinking_delta` — A chunk of extended thinking (verbose only)
- `tool_use_start` — A tool call is beginning
- `error` — Something went wrong

## Modes

The mode system controls which tools the agent can access and what instructions it gets:

**Agent** — Full access to everything. Read, write, execute, search, create. This is the default "do things" mode. The model can read your files, edit them, run shell commands, create new files, manage todos — the works.

**Plan** — Read-only exploration plus plan creation. When a task is ambiguous, has multiple valid approaches, or touches many systems, the agent switches here to think through the design before writing code. It can read and search, but it can't modify files.

**Ask** — Read-only Q&A. For understanding code without touching it. "What does this function do?" "How does auth work in this codebase?" The agent can read and search but can't make any changes.

**Debug** — Read plus limited shell execution. For systematic investigation of bugs with runtime evidence. The agent can read files, search, and run commands to gather diagnostic information, but can't edit code.

The mode transitions are intentionally one-directional from Agent → Plan. You don't accidentally end up in a more powerful mode.

## Quick Start

```bash
# Clone and install
git clone <your-repo-url>
cd cursor-agent-open
npm install

# Build
npm run build

# Run with a prompt
ANTHROPIC_API_KEY=sk-ant-... npx cursor-agent run -p "Read the package.json and tell me about this project"

# Interactive mode (multi-turn conversation)
ANTHROPIC_API_KEY=sk-ant-... npx cursor-agent run -i

# With OpenAI-compatible models
OPENAI_API_KEY=sk-... npx cursor-agent run --provider openai --model gpt-4o -p "What files are in this directory?"

# Verbose mode (see thinking tokens and tool details)
ANTHROPIC_API_KEY=sk-ant-... npx cursor-agent run -v -p "Fix the bug in src/utils.ts"

# Use a specific mode
ANTHROPIC_API_KEY=sk-ant-... npx cursor-agent run --mode plan -p "How should I add authentication to this app?"
```

### CLI Options

```
cursor-agent run [options]

  -p, --prompt <text>      The prompt to send to the agent
  -f, --file <path>        Read prompt from a file
  -m, --mode <mode>        Agent mode: agent, plan, ask, debug (default: agent)
  --model <name>           Model name (default: claude-sonnet-4-6)
  --provider <type>        Model provider: anthropic, openai (default: anthropic)
  --api-key <key>          API key (or set ANTHROPIC_API_KEY / OPENAI_API_KEY)
  --base-url <url>         Custom API base URL
  --max-tokens <n>         Max output tokens (default: 16384)
  --max-turns <n>          Max agent turns (default: 50)
  -w, --workspace <path>   Workspace path (default: current directory)
  -v, --verbose            Show thinking tokens and tool details
  -i, --interactive        Interactive multi-turn conversation
```

## What's different from the real Cursor?

Let's be honest about what this does and doesn't do.

**What's here:**
- A complete system prompt, modeled after what Cursor shows in a live session
- All 20 tool definitions with full JSON schemas
- The core agent loop (prompt → model → tools → repeat)
- Mode system (agent, plan, ask, debug) with tool access control
- Real file I/O — reads, writes, string replacement, deletion
- Real shell execution with background process support
- Grep (via ripgrep), glob, and keyword-based search
- Streaming responses with real-time output
- Anthropic and OpenAI-compatible model providers
- 416 protobuf-inspired type definitions based on `agent.v1` naming patterns

**What's not here:**
- VS Code integration — this is a CLI, not an editor extension
- Cursor's model routing proxy — you bring your own API key
- Semantic search via embeddings — we fall back to keyword search
- Browser automation and MCP server management
- Shadow workspaces for safe edits
- Sub-agent spawning (Task tool returns a placeholder)
- The protobuf-based RPC protocol between IDE and agent — we call the model API directly
- The proprietary billing and usage tracking layer

## How this was built

We spent a bunch of time using Cursor, paying attention to how the agent behaves, and then tried to build something that works the same way:

1. **Studied the agent's behavior** — Watched how Cursor's agent calls tools, what shows up in streaming responses, how it handles modes, and what error messages it produces.

2. **Looked at the system prompt** — The system prompt is visible in the agent's own instructions during a live session. We used it as a reference for the behavioral contract.

3. **Mapped the tool schemas** — Tool definitions are part of what the model sees. We wrote our own versions based on what the agent can do.

4. **Noticed the protobuf types** — The `agent.v1.*` type names are visible as string literals in the extension files. We used those names to sketch out TypeScript interfaces for the protocol.

5. **Used public libraries** — `@anthropic-ai/claude-agent-sdk` is a public npm package. We reimplemented the tool handlers using the same underlying Node.js APIs (fs, child_process, glob, etc.).

6. **Wrote it from scratch** — Everything is original TypeScript, written based on what we observed and what made sense. It's a hobby project, not a decompilation.

## Project Status

This is v0.1.0 — a working proof of concept. The agent loop works, tools execute against real filesystems, and you can have multi-turn conversations with Claude or GPT-4 through the CLI. But it's early. Expect rough edges.

Contributions are welcome, especially around:
- Sub-agent spawning (the `Task` tool)
- Embedding-based semantic search
- Better error handling and recovery
- Additional model providers

## License

MIT

---

*A weekend project by people who were curious what happens when you type a message in Cursor and the AI starts editing your files.*
