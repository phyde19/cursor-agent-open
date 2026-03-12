import { spawn } from 'node:child_process';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';

async function tryRipgrep(args: string[], cwd: string): Promise<{ success: boolean; output: string }> {
  return new Promise((res) => {
    const child = spawn('rg', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d: Buffer) => { stdout += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });

    child.on('error', () => res({ success: false, output: '' }));
    child.on('exit', (code) => {
      if (code !== null && code <= 1) {
        res({ success: true, output: stdout });
      } else {
        res({ success: false, output: stderr });
      }
    });
  });
}

async function nodeFallbackGrep(
  pattern: string,
  searchPath: string,
  caseInsensitive: boolean,
): Promise<string> {
  const flags = caseInsensitive ? 'gi' : 'g';
  const regex = new RegExp(pattern, flags);
  const results: string[] = [];

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        try {
          const content = await readFile(fullPath, 'utf-8');
          if (content.includes('\0')) continue;
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (regex.test(lines[i])) {
              results.push(`${fullPath}:${i + 1}:${lines[i]}`);
              if (results.length >= 1000) return;
            }
            regex.lastIndex = 0;
          }
        } catch {
          // skip unreadable files
        }
      }
    }
  }

  await walk(searchPath);
  return results.join('\n');
}

export async function handleGrep(input: Record<string, any>, workspacePath: string): Promise<string> {
  const pattern: string = input.pattern;
  const searchPath = input.path ? resolve(workspacePath, input.path) : workspacePath;
  const outputMode: string = input.output_mode ?? 'content';
  const headLimit: number | undefined = input.head_limit;
  const offset: number = input.offset ?? 0;
  const caseInsensitive: boolean = input['-i'] ?? input.case_insensitive ?? false;
  const multiline: boolean = input.multiline ?? false;
  const contextBefore: number | undefined = input['-B'] ?? input.context_before;
  const contextAfter: number | undefined = input['-A'] ?? input.context_after;
  const contextAround: number | undefined = input['-C'] ?? input.context;
  const globFilter: string | undefined = input.glob;
  const typeFilter: string | undefined = input.type;

  const rgArgs: string[] = [];

  if (caseInsensitive) rgArgs.push('-i');
  if (multiline) rgArgs.push('-U', '--multiline-dotall');

  if (outputMode === 'files_with_matches') {
    rgArgs.push('-l');
  } else if (outputMode === 'count') {
    rgArgs.push('-c');
  } else {
    rgArgs.push('-n');
  }

  if (contextAround !== undefined) rgArgs.push('-C', String(contextAround));
  if (contextBefore !== undefined) rgArgs.push('-B', String(contextBefore));
  if (contextAfter !== undefined) rgArgs.push('-A', String(contextAfter));

  if (globFilter) rgArgs.push('--glob', globFilter);
  if (typeFilter) rgArgs.push('--type', typeFilter);

  rgArgs.push('--', pattern, searchPath);

  const rg = await tryRipgrep(rgArgs, workspacePath);

  let output: string;
  if (rg.success) {
    output = rg.output;
  } else {
    output = await nodeFallbackGrep(pattern, searchPath, caseInsensitive);
  }

  if (!output.trim()) {
    return 'No matches found.';
  }

  let lines = output.split('\n');

  if (offset > 0) {
    lines = lines.slice(offset);
  }

  if (headLimit !== undefined && headLimit > 0) {
    lines = lines.slice(0, headLimit);
  }

  const result = lines.join('\n').trimEnd();

  if (result.length > 100_000) {
    return result.slice(0, 100_000) + '\n\n... (output truncated)';
  }

  return result;
}
