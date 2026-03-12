// ---------------------------------------------------------------------------
// Context template builders for injecting IDE state into conversations.
// Each function returns an XML-tagged block matching Cursor's format.
// ---------------------------------------------------------------------------

export interface UserInfoParams {
  osVersion: string;
  shell: string;
  workspacePath: string;
  isGitRepo: boolean;
  todayDate: string;
  terminalsFolderPath: string;
}

export interface OpenFileEntry {
  path: string;
  focused: boolean;
  cursorLine?: number;
  totalLines?: number;
}

export interface TerminalEntry {
  id: string;
  pid: number;
  cwd: string;
  lastCommand?: string;
  lastExitCode?: number;
  isRunning: boolean;
}

export interface DiagnosticEntry {
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

export function buildUserInfoBlock(params: UserInfoParams): string {
  return `<user_info>
OS Version: ${params.osVersion}

Shell: ${params.shell}

Workspace Path: ${params.workspacePath}

Is directory a git repo: ${params.isGitRepo ? 'Yes' : 'No'}

Today's date: ${params.todayDate}

Terminals folder: ${params.terminalsFolderPath}
</user_info>`;
}

export function buildOpenFilesBlock(files: OpenFileEntry[]): string {
  if (files.length === 0) {
    return `<open_and_recently_viewed_files>
Recently viewed files (recent at the top, oldest at the bottom):

User currently doesn't have any open files in their IDE.

Note: these files may or may not be relevant to the current conversation. Use the read file tool if you need to get the contents of some of them.
</open_and_recently_viewed_files>`;
  }

  const recentFiles: string[] = [];
  const focusedEntries: string[] = [];

  for (const f of files) {
    let line = `- ${f.path}`;
    if (f.totalLines != null) line += ` (total lines: ${f.totalLines})`;
    recentFiles.push(line);

    if (f.focused) {
      let focusLine = `- ${f.path} (currently focused file`;
      if (f.cursorLine != null) focusLine += `, cursor is on line ${f.cursorLine}`;
      if (f.totalLines != null) focusLine += `, total lines: ${f.totalLines}`;
      focusLine += ')';
      focusedEntries.push(focusLine);
    }
  }

  const focusedSection =
    focusedEntries.length > 0
      ? `\nFiles that are currently open and visible in the user's IDE:\n${focusedEntries.join('\n')}`
      : '';

  return `<open_and_recently_viewed_files>
Recently viewed files (recent at the top, oldest at the bottom):
${recentFiles.join('\n')}
${focusedSection}
Note: these files may or may not be relevant to the current conversation. Use the read file tool if you need to get the contents of some of them.
</open_and_recently_viewed_files>`;
}

export function buildTerminalStateBlock(terminals: TerminalEntry[]): string {
  if (terminals.length === 0) {
    return `<terminal_state>
No active terminals.
</terminal_state>`;
  }

  const entries = terminals.map((t) => {
    const lines = [
      `--- Terminal ${t.id} ---`,
      `pid: ${t.pid}`,
      `cwd: ${t.cwd}`,
    ];
    if (t.lastCommand != null) lines.push(`last_command: ${t.lastCommand}`);
    if (t.lastExitCode != null) lines.push(`last_exit_code: ${t.lastExitCode}`);
    lines.push(`running: ${t.isRunning}`);
    return lines.join('\n');
  });

  return `<terminal_state>
${entries.join('\n\n')}
</terminal_state>`;
}

export function buildLinterErrorsBlock(diagnostics: DiagnosticEntry[]): string {
  if (diagnostics.length === 0) {
    return `<linter_errors>
No linter errors detected.
</linter_errors>`;
  }

  const lines = diagnostics.map(
    (d) => `${d.file}:${d.line}:${d.column} [${d.severity}] ${d.message}`,
  );

  return `<linter_errors>
${lines.join('\n')}
</linter_errors>`;
}
