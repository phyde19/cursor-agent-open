---
name: "Add FILE_TREE.md overview"
overview: "Create a new `FILE_TREE.md` at the project root that gives a focused, navigable overview of the file tree — distinct from the broader README and deep architecture doc already present."
todos:
  - id: "1"
    content: "Create FILE_TREE.md at the workspace root with: annotated ASCII tree, per-directory summaries, call-chain note, and config/reference entries."
    status: "pending"

---

## Context

The repo already contains two documents that touch on file structure:
- `README.md` — includes a tree in the "Architecture" section, but it's embedded inside a long document covering reverse-engineering methodology, the agent loop, modes, etc.
- `reference/architecture.md` — a deep technical reference; has a "Key Files in This Project" table at the bottom.

Neither is a standalone, skimmable file-tree overview. The new file fills that gap.

## What the new file should contain

`FILE_TREE.md` at the project root:

1. **Annotated tree** — the full directory/file tree rendered as an ASCII tree, with a one-line description next to every file (matching the level of detail in the README tree but extended to include `config/` and `reference/`).

2. **Section summaries** — short paragraphs (3-5 sentences each) for the five top-level source directories:
   - `src/agent/` — the orchestrator loop, conversation history, mode system
   - `src/model/` — provider abstraction, Anthropic and OpenAI adapters
   - `src/prompt/` — system prompt builder, tool schemas, context injection
   - `src/protocol/` — reconstructed protobuf types
   - `src/tools/` — all 16 tool handlers + registry

3. **Dependency/import map** — a short prose note on the call chain from entry point to execution: `cli.ts` → `orchestrator.ts` → `model/provider.ts` → tool `registry.ts`, so a reader can trace the code in one pass.

4. **Config and reference** — one-liners for `config/default.json`, `reference/architecture.md`, `reference/protobuf-types.md`.

## What it is NOT

- Not a duplicate of `README.md` (no installation, no usage examples, no reverse-engineering history).
- Not a duplicate of `reference/architecture.md` (no protocol deep-dives, no streaming event tables).
- Pure navigation aid.

## File location and name

`FILE_TREE.md` at the workspace root — sibling to `README.md`. This is the conventional name for this kind of document and is immediately discoverable.
