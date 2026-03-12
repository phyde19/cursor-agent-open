// Real Cursor uses the VS Code diagnostics API (vscode.languages.getDiagnostics)
// to fetch linter errors for files. In CLI mode, we don't have access to the
// language server infrastructure, so this returns a stub response.

export async function handleReadLints(input: Record<string, any>, _workspacePath: string): Promise<string> {
  const paths: string[] | undefined = input.paths;

  if (paths && paths.length > 0) {
    return `No linter diagnostics available for [${paths.join(', ')}] (running outside VS Code).`;
  }

  return 'No linter diagnostics available (running outside VS Code).';
}
