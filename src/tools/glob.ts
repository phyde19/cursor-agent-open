import { glob } from 'glob';
import { stat } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

export async function handleGlob(input: Record<string, any>, workspacePath: string): Promise<string> {
  let pattern: string = input.glob_pattern;
  const targetDir = input.target_directory
    ? resolve(workspacePath, input.target_directory)
    : workspacePath;

  if (!pattern.startsWith('**/')) {
    pattern = '**/' + pattern;
  }

  let matches: string[];
  try {
    matches = await glob(pattern, {
      cwd: targetDir,
      absolute: true,
      nodir: true,
      dot: false,
      ignore: ['**/node_modules/**', '**/.git/**'],
    });
  } catch (err: any) {
    throw new Error(`Glob error: ${err.message}`);
  }

  if (matches.length === 0) {
    return 'No files matched the pattern.';
  }

  const withMtime = await Promise.all(
    matches.map(async (filePath) => {
      try {
        const s = await stat(filePath);
        return { path: filePath, mtime: s.mtimeMs };
      } catch {
        return { path: filePath, mtime: 0 };
      }
    })
  );

  withMtime.sort((a, b) => b.mtime - a.mtime);

  const result = withMtime.map((f) => relative(workspacePath, f.path)).join('\n');

  return `Found ${withMtime.length} file(s):\n${result}`;
}
